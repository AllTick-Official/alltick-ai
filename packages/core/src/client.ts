import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { credential, sanitize, safeText } from './redaction.js'
import { resolveSymbol } from './routing.js'
import { spec, type Endpoint, type Interval } from './spec.js'
import { diagnose } from './diagnose.js'

type Item = { code: string; interval?: Interval }
export type Request = {
  symbols?: string[]
  items?: Item[]
  interval?: Interval
  limit?: number
  end?: number
  exchange?: string
  page?: number
  size?: number
}
const queues = new Map<string, Promise<number>>()
async function paced<T>(key: string, halt: boolean, fn: () => Promise<T>) {
  const id = createHash('sha256').update(key).digest('hex')
  // 停复牌在独立队列等待，再进入同凭据的公共队列，避免阻塞其他行情。
  const send = () => enqueue(id, spec.limits.paceMs, fn)
  return halt ? enqueue(id + ':halts', spec.limits.haltPaceMs, send) : send()
}
function enqueue<T>(id: string, delay: number, fn: () => Promise<T>) {
  const result = (queues.get(id) ?? Promise.resolve(0)).then(async (until) => {
    const remaining = until - performance.now()
    if (remaining > 0) await wait(Math.ceil(remaining))
    return fn()
  })
  // 只有排队的请求需要等待。空闲计时器不能让单次 CLI 常驻一分钟。
  function cooldown() {
    const until = performance.now() + delay
    const cleanup = setTimeout(() => {
      if (queues.get(id) === next) queues.delete(id)
    }, delay)
    cleanup.unref()
    return until
  }
  const next = result.then(cooldown, cooldown)
  queues.set(id, next)
  return result
}
export class ValidationError extends Error {}
function integer(n: number, max = Number.MAX_SAFE_INTEGER, min = 1) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error('invalid_number')
  return n
}
function bar(item: Item, req: Request, batch: boolean, http: string) {
  const interval = item.interval ?? req.interval ?? '1d'
  if (!Object.hasOwn(spec.intervals, interval)) throw new Error('invalid_interval')
  const stockLimits = spec.marketIntervalLimits['quote-stock-b-api']
  if (http === spec.routes.stock.http && stockLimits.excludedIntervals.includes(interval))
    throw new ValidationError(
      'Stocks do not support ' +
        interval +
        ' candles. Choose ' +
        stockLimits.allowedIntervals.join(', ') +
        '.',
    )
  return {
    code: item.code,
    kline_type: spec.intervals[interval],
    kline_timestamp_end: batch ? 0 : integer(req.end ?? 0, Number.MAX_SAFE_INTEGER, 0),
    query_kline_num: batch ? spec.limits.batchBars : integer(req.limit ?? 50, spec.limits.bars),
    adjust_type: 0,
  }
}
function provenance(source: string, trace?: unknown) {
  return {
    source,
    readOnly: true,
    fetchedAt: new Date().toISOString(),
    traceId: typeof trace === 'string' ? safeText(trace) : null,
  }
}
export const credentialGuidance = {
  envVar: 'ALLTICK_API_KEY',
  fallbackEnvVar: 'ALLTICK_API_TOKEN',
  registerUrl: 'https://alltick.co/register',
  dashboardUrl: 'https://alltick.co/dashboard',
  nextStep:
    'Register for free at https://alltick.co/register, copy your API Token from https://alltick.co/dashboard, set ALLTICK_API_KEY in your shell or MCP host secret store (never paste it into prompts or committed config files), restart your client, then run verify_connection with live: true.',
} as const
export function missingCredential(source: string = spec.origin) {
  return {
    ...provenance(source),
    error: 'missing_credential' as const,
    ...credentialGuidance,
  }
}
async function request(name: Endpoint, req: Request, items: Item[], key: string) {
  const ep = spec.endpoints[name],
    halt = name === 'halts'
  let path = ep.path
  let body: string | undefined
  if (halt) {
    const exchange = req.exchange ?? 'nasdaq'
    if (!spec.exchanges.includes(exchange)) throw new Error('invalid_exchange')
    path = path
      .replace('{exchange}', exchange)
      .replace('{page}', String(integer(req.page ?? 1, spec.limits.haltMaxPage)))
      .replace('{size}', String(integer(req.size ?? 10, spec.limits.haltMaxSize)))
  } else {
    const http = resolveSymbol(items[0].code).http
    path = path.replace('{market}', http)
    const data =
      name === 'kline'
        ? bar(items[0], req, false, http)
        : name === 'batch-kline'
          ? { [ep.input]: items.map((i) => bar(i, req, true, http)) }
          : { symbol_list: items.map(({ code }) => ({ code })) }
    body = JSON.stringify({ trace: randomUUID(), data })
  }
  const source = spec.origin + path,
    url = new URL(source)
  if (ep.input === 'query') {
    url.searchParams.set('query', body!)
    body = undefined
  }
  return paced(key, halt, async () => {
    try {
      const response = await fetch(url, {
        method: ep.method,
        headers: { 'X-API-Key': key, 'Content-Type': 'application/json' },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(spec.limits.timeoutMs),
      })
      const json = await response.json().catch(() => null)
      const meta = provenance(source, json?.trace)
      const rows = halt ? json?.data : json?.data?.[ep.result]
      if (!response.ok || !(halt ? json?.success === true : json?.ret === 200) || !Array.isArray(rows)) {
        return {
          ...meta,
          error: diagnose({
            httpStatus: response.status,
            ret: typeof json?.ret === 'number' ? json.ret : undefined,
            message: typeof json?.msg === 'string' ? json.msg : '',
          }),
        }
      }
      const missing =
        halt || name === 'kline'
          ? []
          : items
              .filter(
                (i) =>
                  !rows.some(
                    (row) =>
                      row?.code === i.code ||
                      row?.symbol === i.code ||
                      (name === 'stock-info' && row?.symbol === i.code.split('.')[0]),
                  ),
              )
              .map((i) => i.code)
      return {
        ...meta,
        data: sanitize(rows),
        ...(name === 'kline' ? { code: items[0].code, interval: req.interval ?? '1d' } : {}),
        ...(halt
          ? {
              totalCount: typeof json.totalCount === 'number' ? json.totalCount : undefined,
              timestamp: typeof json.timestamp === 'string' ? safeText(json.timestamp) : undefined,
            }
          : {}),
        ...(missing.length ? { missing } : {}),
      }
    } catch {
      return { ...provenance(source), error: { reason: 'network_or_timeout' } }
    }
  })
}
export async function market(name: Endpoint, req: Request = {}) {
  const key = credential()
  if (name === 'halts') {
    if (!key) return missingCredential()
    return request(name, req, [], key)
  }
  const items: Item[] = req.items ?? req.symbols?.map((code) => ({ code })) ?? []
  integer(items.length, name === 'kline' ? 1 : spec.limits.symbols)
  const groups = new Map<string, Item[]>()
  const results: Record<string, unknown>[] = []
  for (const [index, item] of items.entries()) {
    let resolved: ReturnType<typeof resolveSymbol>
    try {
      resolved = resolveSymbol(item.code)
      if (name === 'stock-info' && !resolved.equity) throw new Error()
    } catch {
      results.push({ ...provenance(spec.origin), index, error: 'invalid_or_unsupported_symbol' })
      continue
    }
    if (name === 'kline' || name === 'batch-kline')
      bar({ ...item, code: resolved.code }, req, name === 'batch-kline', resolved.http)
    const group = groups.get(resolved.http) ?? []
    group.push({ ...item, code: resolved.code })
    groups.set(resolved.http, group)
  }
  if (!key) return missingCredential()
  for (const group of groups.values()) {
    const result = await request(name, req, group, key)
    if (
      group.length > 1 &&
      'error' in result &&
      'httpStatus' in result.error &&
      [200, 400].includes(result.error.httpStatus ?? 0) &&
      result.error.reason === 'symbol'
    ) {
      for (const item of group)
        results.push({ symbol: item.code, ...(await request(name, req, [item], key)) })
    } else results.push(result)
  }
  return results.length === 1 ? results[0] : { ...provenance(spec.origin), results }
}
