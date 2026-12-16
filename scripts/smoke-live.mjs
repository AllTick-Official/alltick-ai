import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { spec } from '@alltick/core'
const key = process.env.ALLTICK_API_KEY
if (!key) {
  console.error('Live credential required.')
  process.exit(1)
}
const env = { ALLTICK_API_KEY: key }
const pause = (ms = 1300) => new Promise((r) => setTimeout(r, ms))
let nextHalt = 0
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
  if (label.startsWith('batch-kline') || label === 'get_klines batch') {
    if (
      rows.length !== 2 ||
      !['AAPL.US', '700.HK'].every((code) =>
        rows.some(
          (row) =>
            row.code === code &&
            row.kline_data?.length === 2 &&
            row.kline_data.every((bar) => bar.timestamp && bar.close_price),
        ),
      )
    )
      throw new Error()
  }
  console.log(label, 'OK', rows.length, 'rows', data.traceId === null ? 'no trace' : 'trace present')
}
for (const args of [
  'halts --exchange nasdaq --page 1 --size 2',
  'resolve 腾讯',
  'verify',
  'quote AAPL.US 700.HK',
  'kline EURUSD --interval 1h --limit 3',
  'batch-kline AAPL.US:1d,700.HK:1d',
  'depth AAPL.US',
  'stock-info 700.HK',
  'stream BTCUSDT --channel trade --seconds 4 --max-events 5',
]) {
  try {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      ['skills/alltick-market-data/scripts/alltick.mjs', ...args.split(' ')],
      { env, timeout: 20000 },
    )
    if (stderr) throw new Error()
    if (args.startsWith('resolve')) {
      if (stdout.includes(key) || JSON.parse(stdout)[0]?.code !== '700.HK') throw new Error()
      console.log('resolve OK')
    } else check(args, stdout)
  } catch {
    console.error(args, 'FAILED')
    process.exitCode = 1
  }
  if (args.startsWith('halts')) nextHalt = Date.now() + spec.limits.haltPaceMs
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
  for (const [name, input, expected] of [
    ['search_api_docs', { query: '盘口' }, 'tick_list'],
    ['get_endpoint_spec', { endpoint: 'batch-kline' }, 'symbol_list'],
    ['resolve_symbol', { symbol: '腾讯' }, '700.HK'],
    ['diagnose_error', { ret: 600 }, 'symbol'],
  ]) {
    try {
      const response = await client.callTool({ name, arguments: input })
      if (
        response.isError ||
        JSON.stringify(response).includes(key) ||
        !response.content[0].text.includes(expected)
      )
        throw new Error()
      console.log(name, 'OK')
    } catch {
      console.error(name, 'FAILED')
      process.exitCode = 1
    }
  }
  for (const [name, input] of [
    ['verify_connection', { live: true }],
    ['get_klines', { mode: 'single', symbol: 'EURUSD', interval: '1h', limit: 3 }],
    [
      'get_klines',
      {
        mode: 'batch',
        items: [
          { code: 'AAPL.US', interval: '1d' },
          { code: '700.HK', interval: '1d' },
        ],
      },
    ],
    ['get_order_book', { symbols: ['AAPL.US'] }],
    ['get_stock_info', { symbols: ['700.HK'] }],
    ['get_quotes', { symbols: ['AAPL.US', '700.HK'] }],
    ['get_trading_halts', { exchange: 'nasdaq', page: 1, size: 2 }],
  ]) {
    try {
      if (name === 'get_trading_halts') await pause(Math.max(0, nextHalt - Date.now()))
      const response = await client.callTool({ name, arguments: input })
      if (response.isError || JSON.stringify(response).includes(key)) throw new Error()
      check(input.mode ? name + ' ' + input.mode : name, response.content[0].text)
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
