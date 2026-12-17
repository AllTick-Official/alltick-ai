import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { verify, resolveSymbol, market, stream, spec, diagnose, lookup, search } from '@alltick/core'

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
test('kline and batch-kline specs expose marketIntervalLimits and kline path note', () => {
  for (const name of ['kline', 'batch-kline']) {
    const ep = lookup(name)
    assert.deepEqual(ep.marketIntervalLimits['quote-stock-b-api'], {
      excludedIntervals: ['2h', '4h'],
      excludedTypes: [6, 7],
      allowedIntervals: ['1m', '5m', '15m', '30m', '1h', '1d', '1w', '1M'],
    })
    assert.deepEqual(ep.marketIntervalLimits['quote-b-api'], {
      excludedIntervals: [],
      excludedTypes: [],
      allowedIntervals: ['1m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w', '1M'],
    })
  }
  const kline = lookup('kline')
  assert.match(kline.pathNote, /GET \/\{market\}\/v1\/kline\?query=<encodedJSON>/)
  assert.match(kline.pathNote, /GET \/\{market\}\/v1\/kline\/\{encodedJSON\}/)
  assert.equal('marketIntervalLimits' in lookup('quote'), false)
})
test('verify flags market-prefixed trading status paths and path-parameter kline form', async () => {
  for (const snippet of [
    'GET https://quote.alltick.co/quote-stock-b-api/v1/trading-status/nasdaq/1/10',
    'GET https://quote.alltick.co/quote-b-api/v1/trading-status/sse/1/10',
    'GET /{market}/v1/trading-status/nyse/1/10',
  ]) {
    const r = await verify(snippet, false)
    assert.ok(
      r.issues.some((issue) => issue.includes('/v1/trading-status/{exchange}/{page}/{size}')),
      snippet,
    )
  }
  assert.deepEqual(
    (await verify('GET https://quote.alltick.co/v1/trading-status/nasdaq/1/10', false)).issues,
    [],
  )
  for (const snippet of [
    'GET https://quote.alltick.co/quote-b-api/v1/kline/%7B%22trace%22%3A%221%22%7D',
    'GET /quote-stock-b-api/v1/kline/{encodedJSON}',
  ]) {
    const r = await verify(snippet, false)
    assert.ok(
      r.issues.some(
        (issue) =>
          issue.includes('GET /{market}/v1/kline?query=<encodedJSON>') &&
          issue.includes('GET /{market}/v1/kline/{encodedJSON}'),
      ),
      snippet,
    )
  }
  assert.deepEqual(
    (await verify('GET https://quote.alltick.co/quote-b-api/v1/kline?query=%7B%7D', false)).issues,
    [],
  )
})
test('runtime rejects 2h and 4h candles for stock routes in single and batch modes before network', async (t) => {
  process.env.ALLTICK_API_KEY = 'test-halt-bucket'
  const oldPace = spec.limits.paceMs
  spec.limits.paceMs = 1
  t.after(() => {
    spec.limits.paceMs = oldPace
    delete process.env.ALLTICK_API_KEY
  })
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ path: url.pathname, body: options.body ?? url.searchParams.get('query') })
    return Response.json({ ret: 200, data: { kline_list: [{ open_price: '1.0' }] } })
  })
  for (const symbol of ['AAPL.US', 'Apple', '700.HK', '600519.SH', '.SPX.US']) {
    for (const interval of ['2h', '4h']) {
      await assert.rejects(
        market('kline', { symbols: [symbol], interval }),
        (err) =>
          err.message.includes(`Stocks do not support ${interval} candles.`) &&
          err.message.includes('1m, 5m, 15m, 30m, 1h, 1d, 1w, 1M'),
      )
      await assert.rejects(
        market('batch-kline', {
          items: [
            { code: 'EURUSD', interval: '2h' },
            { code: symbol, interval },
          ],
        }),
        (err) =>
          err.message.includes(`Stocks do not support ${interval} candles.`) &&
          err.message.includes('1m, 5m, 15m, 30m, 1h, 1d, 1w, 1M'),
      )
    }
  }
  assert.equal(calls.length, 0)
  for (const [symbol, interval, expectedType] of [
    ['EURUSD', '2h', 6],
    ['BTCUSDT', '4h', 7],
  ]) {
    const r = await market('kline', { symbols: [symbol], interval, limit: 3 })
    assert.equal(r.error, undefined)
    assert.equal(JSON.parse(calls.at(-1).body).data.kline_type, expectedType)
    assert.equal(calls.at(-1).path, '/quote-b-api/v1/kline')
  }
  const mixed = await market('batch-kline', {
    items: [
      { code: 'AAPL.US', interval: '1d' },
      { code: 'EURUSD', interval: '4h' },
    ],
  })
  assert.equal(mixed.results.length, 2)
  assert.ok(mixed.results.every((row) => !row.error))
  for (const args of ['kline AAPL.US --interval 2h', 'batch-kline 700.HK:4h']) {
    const r = spawnSync(
      process.execPath,
      ['skills/alltick-market-data/scripts/alltick.mjs', ...args.split(' ')],
      { encoding: 'utf8', env: {} },
    )
    assert.equal(r.status, 1)
    assert.match(r.stdout, /Stocks do not support (2h|4h) candles\..*1m, 5m, 15m, 30m, 1h, 1d, 1w, 1M/)
  }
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
  assert.equal(entry.version, plugin.version)
  assert.notEqual(entry.strict, false)
  assert.deepEqual(entry.skills, ['./skills/alltick-market-data'])
  assert.match(readFileSync(entry.skills[0] + '/SKILL.md', 'utf8'), /^name: alltick-market-data$/m)
})
test('missing_credential returns actionable onboarding fields across core, stream and bundled CLI', async () => {
  delete process.env.ALLTICK_API_KEY
  delete process.env.ALLTICK_API_TOKEN
  const checks = [
    await market('quote', { symbols: ['AAPL.US'] }),
    await market('kline', { symbols: ['EURUSD'], interval: '1h', limit: 3 }),
    await market('batch-kline', { items: [{ code: 'AAPL.US', interval: '1d' }] }),
    await market('depth', { symbols: ['AAPL.US'] }),
    await market('stock-info', { symbols: ['700.HK'] }),
    await market('halts', { exchange: 'nasdaq', page: 1, size: 2 }),
    await stream(['BTCUSDT'], 'trade', 2, 1),
  ]
  for (const res of checks) {
    assert.equal(res.error, 'missing_credential')
    assert.equal(res.envVar, 'ALLTICK_API_KEY')
    assert.equal(res.fallbackEnvVar, 'ALLTICK_API_TOKEN')
    assert.equal(res.registerUrl, 'https://alltick.co/register')
    assert.match(res.nextStep, /https:\/\/alltick\.co\/register/)
    assert.match(res.nextStep, /ALLTICK_API_KEY/)
  }
  for (const args of [
    ['quote', 'AAPL.US'],
    ['halts', '--exchange', 'nasdaq', '--page', '1', '--size', '2'],
    ['stream', 'BTCUSDT', '--seconds', '2', '--max-events', '1'],
  ]) {
    const r = spawnSync(process.execPath, ['skills/alltick-market-data/scripts/alltick.mjs', ...args], {
      encoding: 'utf8',
      env: {},
    })
    assert.equal(r.status, 1, args.join(' '))
    const parsed = JSON.parse(r.stdout)
    assert.equal(parsed.error, 'missing_credential')
    assert.equal(parsed.envVar, 'ALLTICK_API_KEY')
    assert.equal(parsed.fallbackEnvVar, 'ALLTICK_API_TOKEN')
    assert.equal(parsed.registerUrl, 'https://alltick.co/register')
    assert.match(parsed.nextStep, /https:\/\/alltick\.co\/register/)
    assert.match(parsed.nextStep, /ALLTICK_API_KEY/)
  }
  const help = spawnSync(process.execPath, ['skills/alltick-market-data/scripts/alltick.mjs', '--help'], {
    encoding: 'utf8',
    env: {},
  })
  assert.equal(help.status, 0)
  const parsedHelp = JSON.parse(help.stdout)
  assert.equal(parsedHelp.auth.envVar, 'ALLTICK_API_KEY')
  assert.equal(parsedHelp.auth.registerUrl, 'https://alltick.co/register')
})
test('unexpanded client env placeholders do not count as credentials and fall back to ALLTICK_API_TOKEN', async (t) => {
  t.after(() => {
    delete process.env.ALLTICK_API_KEY
    delete process.env.ALLTICK_API_TOKEN
  })
  process.env.ALLTICK_API_KEY = '${env:ALLTICK_API_KEY}'
  delete process.env.ALLTICK_API_TOKEN
  const offline = await verify('', false)
  assert.equal(offline.configured, false)
  assert.equal(offline.registerUrl, 'https://alltick.co/register')
  const missing = await market('quote', { symbols: ['AAPL.US'] })
  assert.equal(missing.error, 'missing_credential')
  assert.equal(missing.dashboardUrl, 'https://alltick.co/dashboard')

  process.env.ALLTICK_API_KEY = '${ALLTICK_API_KEY:-}'
  process.env.ALLTICK_API_TOKEN = 'fallback-real-token'
  const withFallback = await verify('', false)
  assert.equal(withFallback.configured, true)
})
