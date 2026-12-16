import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
const key = process.env.ALLTICK_API_KEY
if (!key) {
  console.error('Live credential required.')
  process.exit(1)
}
const env = { ALLTICK_API_KEY: key }
const pause = () => new Promise((r) => setTimeout(r, 1300))
function check(label, raw) {
  if (raw.includes(key)) throw new Error()
  const json = JSON.parse(raw)
  const data = json.live ?? json
  const rows = data.data ?? data.events
  if (
    !data.readOnly ||
    !data.source ||
    !data.fetchedAt ||
    !('traceId' in data) ||
    data.error ||
    !Array.isArray(rows) ||
    data.missing?.length ||
    data.subscribed === false
  )
    throw new Error()
  console.log(label, 'OK', rows.length, 'rows', data.traceId === null ? 'no trace' : 'trace present')
}
for (const args of [
  'verify',
  'quote AAPL.US 700.HK',
  'kline EURUSD --interval 1h --limit 3',
  'batch-kline AAPL.US:1d,700.HK:1d',
  'depth AAPL.US',
  'stock-info 700.HK',
  'halts --exchange nasdaq --page 1 --size 2',
  'stream BTCUSDT --channel trade --seconds 4 --max-events 5',
]) {
  try {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      ['skills/alltick-market-data/scripts/alltick.mjs', ...args.split(' ')],
      { env, timeout: 20000 },
    )
    if (stderr) throw new Error()
    check(args, stdout)
  } catch {
    console.error(args, 'FAILED')
    process.exitCode = 1
  }
  await pause()
}
const client = new Client({ name: 'smoke', version: '1' })
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['packages/mcp-server/dist/index.js'],
      env,
      stderr: 'ignore',
    }),
  )
  for (const [name, input] of [
    ['get_quotes', { symbols: ['AAPL.US', '700.HK'] }],
    ['get_trading_halts', { exchange: 'nasdaq', page: 1, size: 2 }],
  ]) {
    try {
      const response = await client.callTool({ name, arguments: input })
      check(name, response.content[0].text)
    } catch {
      console.error(name, 'FAILED')
      process.exitCode = 1
    }
  }
} catch {
  console.error('MCP connection failed')
  process.exitCode = 1
} finally {
  await client.close().catch(() => {})
}
