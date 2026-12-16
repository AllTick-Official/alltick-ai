# Symbols and routing

<!-- Generated from spec/alltick-api.json. -->

Stocks and major exchange indices use stock. Unsuffixed FX, crypto, metals, commodities and CFD indices use other. Routing does not establish availability. Confirm unfamiliar codes with the instrument catalog.

```json
{
  "stock": {
    "http": "quote-stock-b-api",
    "ws": "quote-stock-b-ws-api"
  },
  "other": {
    "http": "quote-b-api",
    "ws": "quote-b-ws-api"
  }
}
```

```json
{
  "suffixes": [
    "US",
    "HK",
    "SH",
    "SZ"
  ],
  "indices": [
    ".DJI.US",
    ".IXIC.US",
    ".SPX.US",
    "SPX.US",
    "HSI.HK",
    "HSCEI.HK",
    "HSTECH.HK",
    "000300.SH",
    "000001.SH",
    "399001.SZ"
  ],
  "cfd": [
    "US30",
    "US500",
    "NAS100",
    "HK50",
    "UK100",
    "GER40",
    "JP225"
  ],
  "rule": "Stocks and major exchange indices use stock. Unsuffixed FX, crypto, metals, commodities and CFD indices use other. Routing does not establish availability. Confirm unfamiliar codes with the instrument catalog.",
  "ambiguities": {
    "SPX500": "Use .SPX.US for the S&P 500 cash index or US500 for the CFD. Confirm the intended market before requesting data."
  }
}
```

## Known aliases

- 腾讯 → 700.HK
- 腾讯控股 → 700.HK
- Tencent → 700.HK
- 苹果 → AAPL.US
- Apple → AAPL.US
- AAPL → AAPL.US
- 茅台 → 600519.SH
- 贵州茅台 → 600519.SH
- Moutai → 600519.SH
- 黄金 → GOLD
- XAUUSD → GOLD
- Gold → GOLD
- 白银 → Silver
- XAGUSD → Silver
- Silver → Silver
- BTC → BTCUSDT
- 比特币 → BTCUSDT
- Bitcoin → BTCUSDT
- ETH → ETHUSDT
- EUR/USD → EURUSD
- 欧元美元 → EURUSD
- 恒生指数 → HSI.HK
- 标普500 → .SPX.US
- S&P 500 → .SPX.US
- 道琼斯 → .DJI.US
- 纳斯达克综合指数 → .IXIC.US
