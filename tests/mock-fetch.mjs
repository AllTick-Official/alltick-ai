globalThis.fetch = async (url, { method, body, headers }) => {
  const path = url.pathname
  if (
    headers['X-API-Key'] !== 'sample-key' ||
    url.origin !== 'https://quote.alltick.co' ||
    url.searchParams.has('token')
  )
    throw Error()
  if (path === '/v1/trading-status/nasdaq/1/2' && method === 'GET')
    return Response.json({ success: true, totalCount: 1, data: [{ symbol: 'AAPL' }] })
  const request = JSON.parse(body ?? url.searchParams.get('query'))
  const { data, trace } = request
  if (!trace) throw Error()
  function ok(data) {
    return Response.json({ ret: 200, trace, data })
  }
  if (
    path === '/quote-b-api/v1/kline' &&
    method === 'GET' &&
    data.kline_type === 5 &&
    data.query_kline_num === 3 &&
    data.kline_timestamp_end === 0 &&
    data.adjust_type === 0
  )
    return ok({ kline_list: [{ open_price: '1.10' }] })
  if (method !== 'POST') throw Error()
  if (
    path === '/quote-stock-b-api/v1/batch-kline' &&
    !('data_list' in data) &&
    data.symbol_list[0].code === 'AAPL.US' &&
    data.symbol_list[0].kline_type === 8 &&
    data.symbol_list[0].query_kline_num === 2
  )
    return ok({
      kline_list: [
        {
          code: 'AAPL.US',
          kline_data: [
            { timestamp: '1', close_price: '10' },
            { timestamp: '2', close_price: '11' },
          ],
        },
      ],
    })
  if (data.symbol_list.some((row) => row.code === 'BAD.US'))
    return Response.json({ ret: 600, msg: 'code invalid' })
  if (data.symbol_list[0].code !== 'AAPL.US') throw Error()
  if (path === '/quote-stock-b-api/v1/stock-info') return ok({ static_info_list: [{ symbol: 'AAPL.US' }] })
  if (path === '/quote-stock-b-api/v1/depth') return ok({ tick_list: [{ code: 'AAPL.US', bids: [] }] })
  if (path === '/quote-stock-b-api/v1/quote')
    return ok({ tick_list: [{ code: 'AAPL.US', price: '10.123', unknown: 'sample-key' }] })
  throw Error()
}
