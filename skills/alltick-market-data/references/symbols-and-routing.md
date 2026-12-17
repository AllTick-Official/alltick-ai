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
- テンセント → 700.HK
- 苹果 → AAPL.US
- Apple → AAPL.US
- AAPL → AAPL.US
- アップル → AAPL.US
- 特斯拉 → TSLA.US
- Tesla → TSLA.US
- テスラ → TSLA.US
- 英伟达 → NVDA.US
- Nvidia → NVDA.US
- エヌビディア → NVDA.US
- 阿里巴巴 → 9988.HK
- Alibaba → 9988.HK
- アリババ → 9988.HK
- 茅台 → 600519.SH
- 贵州茅台 → 600519.SH
- 貴州茅台 → 600519.SH
- Moutai → 600519.SH
- マオタイ → 600519.SH
- 黄金 → GOLD
- XAUUSD → GOLD
- Gold → GOLD
- ゴールド → GOLD
- 金 → GOLD
- 白银 → Silver
- XAGUSD → Silver
- Silver → Silver
- シルバー → Silver
- 銀 → Silver
- BTC → BTCUSDT
- 比特币 → BTCUSDT
- Bitcoin → BTCUSDT
- ビットコイン → BTCUSDT
- ETH → ETHUSDT
- 以太坊 → ETHUSDT
- Ethereum → ETHUSDT
- イーサリアム → ETHUSDT
- EUR/USD → EURUSD
- 欧元美元 → EURUSD
- ユーロドル → EURUSD
- 美元日元 → USDJPY
- ドル円 → USDJPY
- 英镑美元 → GBPUSD
- ポンドドル → GBPUSD
- 恒生指数 → HSI.HK
- ハンセン指数 → HSI.HK
- 标普500 → .SPX.US
- S&P 500 → .SPX.US
- S&P500 → .SPX.US
- 米国500 → .SPX.US
- 道琼斯 → .DJI.US
- ダウ平均 → .DJI.US
- NYダウ → .DJI.US
- 纳斯达克 → .IXIC.US
- 纳指 → .IXIC.US
- 纳斯达克综合指数 → .IXIC.US
- ナスダック → .IXIC.US
- ナスダック総合 → .IXIC.US
- 日经225 → JP225
- Nikkei 225 → JP225
- 日経225 → JP225
