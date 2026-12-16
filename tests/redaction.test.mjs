import test from 'node:test'
import assert from 'node:assert/strict'
import { market, output, sanitize, diagnose, verify, credential } from '@alltick/core'
const key = 'private+probe/123'
process.env.ALLTICK_API_TOKEN = key
delete process.env.ALLTICK_API_KEY
test('legacy fallback and primary precedence', () => {
  assert.equal(credential(), key)
  process.env.ALLTICK_API_KEY = 'preferred'
  assert.equal(credential(), 'preferred')
  delete process.env.ALLTICK_API_KEY
})
test('allowlist excludes headers, query secrets, encoded secrets and arbitrary fields', async () => {
  const text = output([
    sanitize({
      headers: { secret: key },
      name_cn: 'X-API-Key: probe',
      code: encodeURIComponent(key),
      extra: 'private',
      symbol: 'wss://example.com/?token=probe',
    }),
    diagnose({ httpStatus: 429, message: key }),
    await verify('token=' + key, false),
  ])
  assert.doesNotMatch(text, /probe|private|headers|extra/)
  assert.match(text, /rate limits/)
})
test('transport failures never include raw exceptions or URLs', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(!url.href.includes(key))
    assert.equal(options.headers['X-API-Key'], key)
    throw Error('token=' + key)
  })
  const r = await market('quote', { symbols: ['BTC'] })
  assert.equal(r.error.reason, 'network_or_timeout')
  assert.doesNotMatch(output(r), /private|probe|token=/)
})
test('malicious error responses never echo headers or msg', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ret: 403, trace: key, msg: 'X-API-Key: ' + key }),
  )
  const r = await market('depth', { symbols: ['BTC'] })
  assert.equal(r.error.ret, 403)
  assert.doesNotMatch(output(r), /private|probe|X-API-Key/)
})
test('socket sends a complete subscription and exposes only sanitized push fields', async (t) => {
  const original = globalThis.WebSocket
  t.after(() => {
    globalThis.WebSocket = original
  })
  const { stream } = await import('@alltick/core')
  let closed = false,
    subscription
  globalThis.WebSocket = class {
    static OPEN = 1
    readyState = 1
    constructor() {
      queueMicrotask(() => this.onopen())
    }
    send(payload) {
      subscription = JSON.parse(payload)
      this.onmessage({
        data: JSON.stringify({
          cmd_id: 22998,
          data: { code: 'BTCUSDT', price: '42', name_cn: key, unknown: key },
        }),
      })
    }
    close() {
      closed = true
    }
  }
  const r = await stream(['BTC', 'ETH'], 'trade', 2, 1)
  assert.ok(closed)
  assert.equal(subscription.cmd_id, 22004)
  assert.deepEqual(subscription.data.symbol_list, [{ code: 'BTCUSDT' }, { code: 'ETHUSDT' }])
  assert.deepEqual(r.events, [{ code: 'BTCUSDT', price: '42', name_cn: '[redacted]' }])
  assert.doesNotMatch(JSON.stringify(r), /token=|private|probe/)
})
test('documented exchange-specific halt fields survive the allowlist', () => {
  const row = {
    haltPeriod: '全天停牌',
    haltDateTime: '2026-01-02 09:30',
    sourceExchange: 'NASDAQ',
    pauseThresholdPrice: '10.05',
    resumeDateTime: null,
  }
  assert.deepEqual(sanitize({ ...row, unknown: 'discard' }), row)
})
test('a short placeholder preserves diagnostics and still masks structured credentials', () => {
  process.env.ALLTICK_API_KEY = 'K'
  try {
    const source = 'https://quote.alltick.co/quote-stock-b-api/v1/quote'
    assert.equal(JSON.parse(output({ source })).source, source)
    assert.equal(sanitize('K'), '[redacted]')
    assert.equal(sanitize('token=K'), '[redacted]')
    assert.equal(sanitize('X-API-Key: K'), '[redacted]')
  } finally {
    delete process.env.ALLTICK_API_KEY
  }
})
test('deep arrays and objects have a bounded sanitizer', () => {
  let value = 'end'
  for (let n = 0; n < 20000; n++) value = n % 2 ? [value] : { asks: value }
  assert.match(JSON.stringify(sanitize(value)), /depth-limit/)
  assert.deepEqual(sanitize(Array(50).fill('1')), Array(50).fill('1'))
})
