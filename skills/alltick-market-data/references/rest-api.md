# REST v1

<!-- Generated from spec/alltick-api.json. -->

https://quote.alltick.co

Send X-API-Key over HTTPS. POST uses application/json. GET kline uses a single URL-encoded query parameter named query.

Replace {market} with the HTTP prefix in symbols-and-routing. Check HTTP and ret = 200 except for trading status.

## quote

`POST /{market}/v1/quote`

Latest trade quotes for one or more symbols. Read data.tick_list.

JSON body

```json
{
  "trace": "<unique-id>",
  "data": {
    "symbol_list": [
      {
        "code": "AAPL.US"
      }
    ]
  }
}
```

## kline

`GET /{market}/v1/kline`

Historical candles for one code. End 0 selects latest.. Read data.kline_list.

Recommended: GET /{market}/v1/kline?query=<encodedJSON>. The server also accepts the path form GET /{market}/v1/kline/{encodedJSON}, but prefer the query parameter.

Encode as query

```json
{
  "trace": "<unique-id>",
  "data": {
    "code": "AAPL.US",
    "kline_type": 8,
    "kline_timestamp_end": 0,
    "query_kline_num": 50,
    "adjust_type": 0
  }
}
```

## batch-kline

`POST /{market}/v1/batch-kline`

Latest two bars per symbol and interval. Use symbol_list for v1. The stock endpoint also accepted data_list in a live comparison. Read data.kline_list.

JSON body

```json
{
  "trace": "<unique-id>",
  "data": {
    "symbol_list": [
      {
        "code": "AAPL.US",
        "kline_type": 8,
        "kline_timestamp_end": 0,
        "query_kline_num": 2,
        "adjust_type": 0
      }
    ]
  }
}
```

## depth

`POST /{market}/v1/depth`

Order book bids and asks. Read data.tick_list.

JSON body

```json
{
  "trace": "<unique-id>",
  "data": {
    "symbol_list": [
      {
        "code": "AAPL.US"
      }
    ]
  }
}
```

## stock-info

`POST /quote-stock-b-api/v1/stock-info`

US, HK and mainland equities only. Read data.static_info_list.

JSON body

```json
{
  "trace": "<unique-id>",
  "data": {
    "symbol_list": [
      {
        "code": "AAPL.US"
      }
    ]
  }
}
```

## halts

`GET /v1/trading-status/{exchange}/{page}/{size}`

Trading halts. Check success, totalCount and data. Trace may be absent. Read data.

Exchanges: sse, nyse, nasdaq

Example: /v1/trading-status/nasdaq/1/2

Page 1–10000, size 1–100. Allow 60 seconds between requests.

## Intervals

- 1m → 1
- 5m → 2
- 15m → 3
- 30m → 4
- 1h → 5
- 2h → 6
- 4h → 7
- 1d → 8
- 1w → 9
- 1M → 10

Stocks do not support kline_type 6 or 7.

## Market interval limits

quote-stock-b-api: 1m, 5m, 15m, 30m, 1h, 1d, 1w, 1M (excludes 2h, 4h).

quote-b-api: 1m, 5m, 15m, 30m, 1h, 2h, 4h, 1d, 1w, 1M.

## Legacy migration only

Old token-query paths to replace: /trade-tick, /kline, /batch-kline, /depth-tick, /static_info, /api/suspension/{exchange}?page=&size=
