import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { verify, resolveSymbol, market, spec, diagnose, lookup, search } from '@alltick/core'

delete process.env.ALLTICK_API_KEY
delete process.env.ALLTICK_API_TOKEN
test('offline checks reject insecure hosts, public secrets and legacy endpoints', async () => {
  for (const snippet of [
    'POST https://api.alltick.co/quote-stock-b-api/v1/quote',
    'POST https://wrong.example/quote-b-api/v1/quote',
    'POST http://quote.alltick.co/quote-stock-b-api/v1/quote',
    'window.fetch(url,{headers:{"X-API-Key": key}})',
    'POST /quote-b-api/batch-kline',
    'GET /quote-b-api/kline',
    'GET /kline?query=abc',
    ...['NEXT_PUBLIC', 'VITE', 'REACT_APP'].map((prefix) => 'process.env.' + prefix + '_ALLTICK_API_KEY'),
  ]) {
    const r = await verify(snippet, false)
    assert.ok(r.issues.length, snippet)
    assert.match(r.nextStep, /ALLTICK_API_KEY/)
    assert.match(r.nextStep, /https:\/\/alltick.co\/register/)
  }
})
test('compliant REST, WSS and backend environment access avoid false alarms', async () => {
  for (const snippet of [
    'api_key = os.environ.get("ALLTICK_API_KEY")',
    'api_key = os.environ["ALLTICK_API_KEY"]',
    'token = process.env.ALLTICK_API_KEY',
    'POST https://quote.alltick.co/quote-b-api/v1/batch-kline',
    'GET /quote-b-api/v1/kline?query=abc',
    'wss://quote.alltick.co/quote-b-ws-api?token=example',
  ]) {
    assert.deepEqual((await verify(snippet, false)).issues, [], snippet)
  }
})
test('all ten interval codes are checked in market context', async () => {
  for (const kline_type of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 1.5]) {
    for (const code of ['AAPL.US', 'EURUSD']) {
      const r = await verify(JSON.stringify({ code, kline_type }), false)
      assert.equal(
        r.issues.length > 0,
        !Number.isInteger(kline_type) ||
          kline_type < 1 ||
          kline_type > 10 ||
          (code === 'AAPL.US' && [6, 7].includes(kline_type)),
      )
    }
  }
})
test('official numeric diagnoses override misleading prose', () => {
  for (const [status, expected] of Object.entries({
    402: 'request',
    600: 'symbol',
    601: 'request',
    603: 'plan_limit',
    604: 'symbol',
    605: 'rate_limit',
    606: 'rate_limit',
  })) {
    const r = diagnose({ httpStatus: 200, ret: Number(status), message: 'invalid token' })
    assert.equal(r.reason, expected)
    assert.equal(r.advice, spec.errors[status])
  }
})
test('Chinese and partial English queries identify relevant documentation', () => {
  for (const [query, name] of Object.entries({
    如何查询K线: 'kline',
    行情: 'quote',
    报价: 'quote',
    停复牌: 'halts',
    盘口: 'depth',
    深度: 'depth',
    股票: 'stock-info',
    心跳: 'ws',
    限流: 'limits',
    'WeBsOcKeT heartbeat': 'ws',
    candlest: 'kline',
    'how to fetch stock quotes': 'quote',
  })) {
    assert.ok(
      search(query).some((row) => row.name === name),
      query,
    )
  }
})
test('inferred routes and ambiguous index names warn before use', () => {
  assert.equal(resolveSymbol('FAKE_SYMBOL_999').confidence, 'inferred')
  const r = resolveSymbol('SPX500')
  assert.match(r.note, /\.SPX\.US/)
  assert.match(r.note, /US500/)
  assert.equal(r.confidence, 'inferred')
  assert.throws(() => resolveSymbol('  '))
})
test('batch example uses the live-supported REST v1 symbol_list contract', () => {
  const ep = lookup('batch-kline')
  assert.equal(ep.input, 'symbol_list')
  assert.deepEqual(ep.example.data, {
    symbol_list: [
      { code: 'AAPL.US', kline_type: 8, kline_timestamp_end: 0, query_kline_num: 2, adjust_type: 0 },
    ],
  })
})
test('halts enforce pagination before network and a separate per-credential minute bucket', async (t) => {
  process.env.ALLTICK_API_KEY = 'test-halt-bucket'
  assert.equal(spec.limits.haltPaceMs, 60000)
  const oldPace = spec.limits.paceMs
  spec.limits.paceMs = 1
  spec.limits.haltPaceMs = 80
  t.after(() => {
    spec.limits.haltPaceMs = 60000
    spec.limits.paceMs = oldPace
    delete process.env.ALLTICK_API_KEY
  })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push({ time: performance.now(), path: url.pathname })
    return url.pathname.endsWith('quote')
      ? Response.json({ ret: 200, data: { tick_list: [] } })
      : Response.json({ success: true, data: [] })
  })
  for (const req of [{ page: 10001 }, { size: 101 }, { page: 0 }, { size: 0 }, { size: 1.5 }])
    await assert.rejects(market('halts', req))
  assert.equal(calls.length, 0)
  await market('halts', { exchange: 'sse', page: 10000, size: 100 })
  await Promise.all([market('halts', { exchange: 'nyse' }), market('quote', { symbols: ['Apple'] })])
  assert.equal(calls[0].path, '/v1/trading-status/sse/10000/100')
  assert.match(calls[1].path, /quote$/)
  assert.match(calls[2].path, /nyse/)
  assert.ok(calls[2].time - calls[0].time >= 79)
})
test('CLI and init explain invalid enums without echoing the input', () => {
  for (const [args, pattern] of [
    ['kline EURUSD --interval invalid', /1m.*1M/],
    ['batch-kline EURUSD:invalid', /1m.*1M/],
    ['halts --exchange invalid', /sse.*nyse.*nasdaq/],
    ['stream BTC --channel invalid', /trade.*depth/],
    ['init --client invalid', /cursor.*claude.*vscode.*codex/],
  ]) {
    const file = args.startsWith('init')
      ? 'packages/mcp-server/dist/index.js'
      : 'skills/alltick-market-data/scripts/alltick.mjs'
    const r = spawnSync(process.execPath, [file, ...args.split(' ')], { encoding: 'utf8', env: {} })
    assert.equal(r.status, 1)
    assert.match(r.stdout + r.stderr, pattern)
  }
})
test('marketplace and plugin agree on a single valid skill path', () => {
  const entry = JSON.parse(readFileSync('.claude-plugin/marketplace.json')).plugins[0]
  const plugin = JSON.parse(readFileSync('.claude-plugin/plugin.json'))
  assert.equal(entry.name, plugin.name)
  assert.notEqual(entry.strict, false)
  assert.deepEqual(entry.skills, ['./skills/alltick-market-data'])
  assert.match(readFileSync(entry.skills[0] + '/SKILL.md', 'utf8'), /^name: alltick-market-data$/m)
})
