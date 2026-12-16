import { parseArgs } from 'node:util'
import { spec, market, verify, resolveSymbol, stream, output, type Endpoint, type Interval } from './index.js'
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
      usage:
        'alltick.mjs verify [--offline] | resolve SYMBOL... | quote SYMBOL... | kline CODE [--interval 1d --limit 50 --end 0] | batch-kline CODE:1d,CODE:1h | depth SYMBOL... | stock-info SYMBOL... | halts [--exchange nasdaq --page 1 --size 10] | stream SYMBOL... [--channel trade --seconds 5 --max-events 10]',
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
} catch {
  console.log('{"error":"Invalid arguments or configuration. See --help."}')
  process.exitCode = 1
}
