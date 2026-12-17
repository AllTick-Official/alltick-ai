import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import test from 'node:test'
import assert from 'node:assert/strict'
async function connect(t, keyed) {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--import', './tests/mock-fetch.mjs', 'packages/mcp-server/dist/index.js'],
      env: { ALLTICK_API_KEY: keyed ? 'sample-key' : '', ALLTICK_API_TOKEN: '' },
    }),
  )
  t.after(() => client.close())
  return client
}
test('stdio discovery, instructions, annotations, prompts, resource and five keyless calls', async (t) => {
  const c = await connect(t, false)
  const instructions = c.getInstructions() ?? ''
  assert.match(instructions, /https:\/\/alltick\.co\/register/)
  assert.match(instructions, /\/dashboard/)
  assert.match(instructions, /ALLTICK_API_KEY/)
  assert.match(instructions, /ALLTICK_API_TOKEN/)
  assert.match(instructions, /missing_credential/)
  const { tools } = await c.listTools()
  assert.equal(tools.length, 10)
  for (const tool of tools) {
    assert.deepEqual(tool.annotations, {
      readOnlyHint: true,
      idempotentHint: true,
      destructiveHint: false,
      openWorldHint:
        tool.name === 'verify_connection' ||
        (tool.name.startsWith('get_') && tool.name !== 'get_endpoint_spec'),
    })
    if (tool.name.startsWith('get_') && tool.name !== 'get_endpoint_spec') {
      assert.match(tool.description ?? '', /ALLTICK_API_KEY/)
      assert.match(tool.description ?? '', /https:\/\/alltick\.co\/register/)
    }
  }
  assert.equal((await c.listPrompts()).prompts.length, 3)
  assert.ok(
    (await c.readResource({ uri: 'alltick://guide/routing-and-limits' })).contents[0].text.includes(
      'quote-b-api',
    ),
  )
  for (const [name, args, expected] of [
    ['search_api_docs', { query: 'depth' }, 'tick_list'],
    ['get_endpoint_spec', { endpoint: 'quote' }, 'POST'],
    ['resolve_symbol', { symbol: '腾讯' }, '700.HK'],
    ['verify_connection', { live: true }, '"configured":false'],
    ['diagnose_error', { ret: 429, message: 'token=sample-key' }, 'rate limits'],
  ]) {
    const r = await c.callTool({ name, arguments: args })
    assert.ok(!r.isError && r.content[0].text.includes(expected), name)
    assert.doesNotMatch(JSON.stringify(r), /sample-key/)
  }
  for (const [name, args] of [
    ['get_quotes', { symbols: ['AAPL.US'] }],
    ['get_klines', { mode: 'single', symbol: 'EURUSD', interval: '1h', limit: 3 }],
    ['get_klines', { mode: 'batch', items: [{ code: 'AAPL.US', interval: '1d' }] }],
    ['get_order_book', { symbols: ['AAPL.US'] }],
    ['get_stock_info', { symbols: ['700.HK'] }],
    ['get_trading_halts', { exchange: 'nasdaq', page: 1, size: 2 }],
  ]) {
    const r = await c.callTool({ name, arguments: args })
    assert.equal(r.isError, true, name)
    const body = r.structuredContent
    assert.equal(body.error, 'missing_credential', name)
    assert.equal(body.envVar, 'ALLTICK_API_KEY', name)
    assert.equal(body.fallbackEnvVar, 'ALLTICK_API_TOKEN', name)
    assert.equal(body.registerUrl, 'https://alltick.co/register', name)
    assert.match(body.nextStep, /https:\/\/alltick\.co\/register/, name)
    assert.match(body.nextStep, /ALLTICK_API_KEY/, name)
    assert.doesNotMatch(JSON.stringify(r), /sample-key/)
  }
})
test('real stdio with mock upstream for five data tools and both candle modes', async (t) => {
  const c = await connect(t, true)
  const symbols = ['Apple']
  for (const [name, args] of [
    ['get_quotes', { symbols }],
    ['get_order_book', { symbols }],
    ['get_stock_info', { symbols }],
    ['get_klines', { mode: 'single', symbol: 'EURUSD', interval: '1h', limit: 3 }],
    ['get_klines', { mode: 'batch', items: [{ code: 'Apple', interval: '1d' }] }],
    ['get_trading_halts', { exchange: 'nasdaq', page: 1, size: 2 }],
  ]) {
    const r = await c.callTool({ name, arguments: args })
    assert.ok(!r.isError, name)
    const data = r.structuredContent
    assert.ok(data.readOnly && data.source && Date.parse(data.fetchedAt))
    assert.equal(data.data.length, 1)
    assert.equal(data.traceId === null, name === 'get_trading_halts')
    if (name === 'get_order_book') assert.deepEqual(data.data[0], { code: 'AAPL.US', bids: [] })
    assert.doesNotMatch(JSON.stringify(r), /sample-key/)
  }
})
test('published Draft-07 schemas and runtime reject bad modes, blank symbols and unbounded pages', async (t) => {
  const { default: Ajv } = await import('ajv')
  const ajv = new Ajv()
  const client = await connect(t, false)
  const schemas = Object.fromEntries(
    (await client.listTools()).tools.map((tool) => [tool.name, ajv.compile(tool.inputSchema)]),
  )
  assert.ok(schemas.get_klines({ mode: 'single', symbol: 'AAPL.US' }))
  assert.ok(schemas.get_klines({ mode: 'batch', items: [{ code: 'AAPL.US', interval: '1d' }] }))
  for (const [name, args] of [
    ['resolve_symbol', { symbol: '' }],
    ['resolve_symbol', { symbol: '   ' }],
    ['get_klines', { mode: 'single' }],
    ['get_klines', { mode: 'single', symbol: '' }],
    ['get_klines', { mode: 'batch' }],
    ['get_klines', { mode: 'batch', items: [] }],
    ['get_klines', { mode: 'single', symbol: 'AAPL.US', items: [{ code: 'AAPL.US', interval: '1d' }] }],
    ['get_trading_halts', { exchange: 'sse', size: 101 }],
    ['get_trading_halts', { exchange: 'nasdaq', page: 10001 }],
  ]) {
    assert.equal(schemas[name](args), false)
    const response = await client.callTool({ name, arguments: args })
    assert.equal(response.isError, true)
    assert.doesNotMatch(response.content[0].text, /missing_credential/)
  }
})

test('stdio preserves successful observations in a rejected mixed quote', async (t) => {
  const c = await connect(t, true)
  const r = await c.callTool({ name: 'get_quotes', arguments: { symbols: ['AAPL.US', 'BAD.US'] } })
  assert.equal(r.isError, false)
  assert.equal(r.structuredContent.results[0].data[0].code, 'AAPL.US')
  assert.equal(r.structuredContent.results[1].error.ret, 600)
})
test('stdio exposes marketIntervalLimits in get_endpoint_spec and blocks stock 2h/4h klines', async (t) => {
  const c = await connect(t, false)
  for (const endpoint of ['kline', 'batch-kline']) {
    const specRes = await c.callTool({ name: 'get_endpoint_spec', arguments: { endpoint } })
    assert.equal(specRes.isError, false)
    assert.deepEqual(specRes.structuredContent.marketIntervalLimits['quote-stock-b-api'].excludedIntervals, [
      '2h',
      '4h',
    ])
  }
  for (const args of [
    { mode: 'single', symbol: 'AAPL.US', interval: '2h' },
    { mode: 'batch', items: [{ code: '700.HK', interval: '4h' }] },
  ]) {
    const r = await c.callTool({ name: 'get_klines', arguments: args })
    assert.equal(r.isError, true)
    assert.match(
      r.content[0].text,
      /Stocks do not support (2h|4h) candles\..*1m, 5m, 15m, 30m, 1h, 1d, 1w, 1M/,
    )
  }
})
