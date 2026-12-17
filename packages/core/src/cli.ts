import { parseArgs } from 'node:util'
import {
  spec,
  market,
  verify,
  resolveSymbol,
  stream,
  output,
  ValidationError,
  type Endpoint,
  type Interval,
} from './index.js'
const choices = {
  interval: Object.keys(spec.intervals),
  exchange: spec.exchanges,
  channel: ['trade', 'depth'],
}
class UsageError extends Error {}
function validateChoice(name: keyof typeof choices, value: string | undefined) {
  if (value !== undefined && !choices[name].includes(value))
    throw new UsageError('Invalid ' + name + '. Choose ' + choices[name].join(', ') + '.')
}
async function run() {
  const {
    values: v,
    positionals: [cmd, ...symbols],
  } = parseArgs({
    allowPositionals: true,
    options: {
      interval: { type: 'string' },
      limit: { type: 'string' },
      end: { type: 'string' },
      exchange: { type: 'string' },
      page: { type: 'string' },
      size: { type: 'string' },
      channel: { type: 'string' },
      seconds: { type: 'string' },
      'max-events': { type: 'string' },
      offline: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })
  if (v.help || !cmd)
    return {
      choices,
      auth: {
        envVar: 'ALLTICK_API_KEY',
        fallbackEnvVar: 'ALLTICK_API_TOKEN',
        registerUrl: 'https://alltick.co/register',
        offlineCommands: ['verify --offline', 'resolve'],
      },
      usage:
        'alltick.mjs verify [--offline] | resolve SYMBOL... | quote SYMBOL... | kline CODE [--interval 1d --limit 50 --end 0] | batch-kline CODE:1d,CODE:1h | depth SYMBOL... | stock-info SYMBOL... | halts [--exchange nasdaq --page 1 --size 10] | stream SYMBOL... [--channel trade --seconds 5 --max-events 10]',
    }
  for (const name of Object.keys(choices) as (keyof typeof choices)[]) validateChoice(name, v[name])
  if (cmd === 'halts') {
    for (const [field, max] of [
      ['page', spec.limits.haltMaxPage],
      ['size', spec.limits.haltMaxSize],
    ] as const) {
      const n = Number(v[field] ?? 1)
      if (!Number.isInteger(n) || n < 1 || n > max)
        throw new UsageError(field + ' must be an integer from 1 to ' + max + '.')
    }
  }
  if (cmd === 'verify') return verify(symbols.join(' '), !v.offline)
  if (cmd === 'resolve' && symbols.length) return symbols.map(resolveSymbol)
  if (cmd === 'stream')
    return stream(
      symbols,
      v.channel as 'trade' | 'depth',
      Number(v.seconds ?? 5),
      Number(v['max-events'] ?? 10),
    )
  if (!Object.hasOwn(spec.endpoints, cmd)) throw new Error()
  const items =
    cmd === 'batch-kline'
      ? symbols
          .flatMap((s) => s.split(','))
          .map((pair) => {
            const [code, interval, extra] = pair.split(':')
            if (extra !== undefined || !interval) throw new Error()
            validateChoice('interval', interval)
            return { code, interval: interval as Interval }
          })
      : undefined
  return market(cmd as Endpoint, {
    symbols,
    items,
    interval: v.interval as Interval,
    limit: Number(v.limit ?? 50),
    end: Number(v.end ?? 0),
    exchange: v.exchange,
    page: Number(v.page ?? 1),
    size: Number(v.size ?? 10),
  })
}
try {
  const result = output(await run())
  console.log(result)
  const parsed = JSON.parse(result)
  if (parsed.error || parsed.live?.error || parsed.results?.every((row: { error?: unknown }) => row.error))
    process.exitCode = 1
} catch (err) {
  console.log(
    output({
      error:
        err instanceof UsageError || err instanceof ValidationError
          ? err.message
          : 'Invalid arguments or configuration. See --help.',
    }),
  )
  process.exitCode = 1
}
