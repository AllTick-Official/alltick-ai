import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveSymbol, verify, spec, market, stream, search } from '@alltick/core'
test('English, Chinese, Japanese and exchange aliases', () => {
  for (const [symbol, code] of Object.entries({
    ' 腾讯 ': '700.HK',
    Tencent: '700.HK',
    テンセント: '700.HK',
    '00700.hk': '700.HK',
    '７００．ＨＫ': '700.HK',
    苹果: 'AAPL.US',
    Apple: 'AAPL.US',
    アップル: 'AAPL.US',
    特斯拉: 'TSLA.US',
    テスラ: 'TSLA.US',
    英伟达: 'NVDA.US',
    エヌビディア: 'NVDA.US',
    阿里巴巴: '9988.HK',
    アリババ: '9988.HK',
    茅台: '600519.SH',
    マオタイ: '600519.SH',
    黄金: 'GOLD',
    XAUUSD: 'GOLD',
    ゴールド: 'GOLD',
    金: 'GOLD',
    白银: 'Silver',
    シルバー: 'Silver',
    銀: 'Silver',
    BTC: 'BTCUSDT',
    ビットコイン: 'BTCUSDT',
    イーサリアム: 'ETHUSDT',
    'EUR/USD': 'EURUSD',
    'ＥＵＲ／ＵＳＤ': 'EURUSD',
    ユーロドル: 'EURUSD',
    ドル円: 'USDJPY',
    ポンドドル: 'GBPUSD',
    ハンセン指数: 'HSI.HK',
    'Ｓ＆Ｐ５００': '.SPX.US',
    ダウ平均: '.DJI.US',
    ナスダック: '.IXIC.US',
    纳指: '.IXIC.US',
    日経225: 'JP225',
  }))
    assert.equal(resolveSymbol(symbol).code, code)
  assert.equal(resolveSymbol('日経225').http, 'quote-b-api')
  assert.equal(resolveSymbol('ハンセン指数').http, 'quote-stock-b-api')
  assert.throws(() => resolveSymbol('AAA?token=123'))
})
test('Japanese doc search matches endpoints and guides', () => {
  assert.ok(search('ローソク足').some((row) => row.name === 'kline'))
  assert.ok(search('板情報').some((row) => row.name === 'depth'))
  assert.ok(search('売買停止').some((row) => row.name === 'halts'))
  assert.ok(search('レート制限').some((row) => row.name === 'limits'))
})
test('CFD and exchange index routes differ', () => {
  for (const code of spec.routing.cfd) assert.equal(resolveSymbol(code).http, 'quote-b-api')
  for (const code of spec.routing.indices) {
    assert.equal(resolveSymbol(code).http, 'quote-stock-b-api')
    assert.equal(resolveSymbol(code).equity, false)
  }
})
test('offline checks flag method, auth, pagination and bar count', async () => {
  const r = await verify(
    'GET /v1/quote?token=demo\n/v1/trading-status/sse?page=1\n{"query_kline_num":501}',
    false,
  )
  assert.equal(r.issues.length, 4)
  assert.equal(r.live, null)
})
test('mixed-market requests isolate invalid inputs and serialize by credential', async (t) => {
  process.env.ALLTICK_API_KEY = 'test-credential'
  const paths = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    paths.push(url.pathname)
    const { data } = JSON.parse(options.body)
    return Response.json({ ret: 200, data: { tick_list: data.symbol_list } })
  })
  const r = await market('quote', { symbols: ['Apple', 'GOLD', '?'] })
  assert.deepEqual(paths, ['/quote-stock-b-api/v1/quote', '/quote-b-api/v1/quote'])
  assert.equal(r.results[0].index, 2)
  assert.equal(r.results[1].data[0].code, 'AAPL.US')
  assert.equal(r.results[2].data[0].code, 'GOLD')
})
test('local limits reject excess bars and unbounded streams', async () => {
  process.env.ALLTICK_API_KEY = 'test-credential'
  await assert.rejects(market('kline', { symbols: ['BTC'], limit: 501 }))
  assert.throws(() => stream(['BTC'], 'trade', 31))
  assert.throws(() => stream(['BTC'], 'depth', 1, 101))
  assert.throws(() => stream(['BTC', 'AAPL.US']))
})
for (const [ret, msg] of [
  [600, 'code invalid'],
  [604, 'code unauthorized'],
])
  test('ret ' + ret + ' isolates an invalid or unauthorized code', async (t) => {
    process.env.ALLTICK_API_KEY = '{{SECRET_sitvocwq}}' + ret
    const calls = []
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      const { data } = JSON.parse(options.body)
      calls.push(data.symbol_list.map((item) => item.code))
      return Response.json(
        data.symbol_list.some((i) => i.code === 'BAD.US')
          ? { ret, msg }
          : { ret: 200, data: { tick_list: data.symbol_list } },
      )
    })
    const r = await market('quote', { symbols: ['AAPL.US', 'BAD.US'] })
    assert.deepEqual(calls, [['AAPL.US', 'BAD.US'], ['AAPL.US'], ['BAD.US']])
    assert.equal(r.results[0].data[0].code, 'AAPL.US')
    assert.equal(r.results[1].error.reason, 'symbol')
  })
for (const ret of [429, 605, 606])
  test('rate limit ' + ret + ' never triggers per-symbol retries', async (t) => {
    process.env.ALLTICK_API_KEY = '{{SECRET_tvtusks2}}'
    const mock = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ ret, msg: 'too many requests' }),
    )
    const r = await market('quote', { symbols: ['Apple', '腾讯'] })
    assert.equal(r.error.reason, 'rate_limit')
    assert.equal(mock.mock.callCount(), 1)
  })
