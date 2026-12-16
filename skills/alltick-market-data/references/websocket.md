# WebSocket

<!-- Generated from spec/alltick-api.json. -->

wss://quote.alltick.co/quote-stock-b-ws-api

wss://quote.alltick.co/quote-b-ws-api

Each subscription replaces the channel list. Re-send the full list on every reconnect. Authenticate with the token query parameter over WSS only. Never log the URL.

Send a heartbeat every 10 seconds. Check acknowledgements and stop at the local event or time limit.

- heartbeat → 22000
- heartbeatAck → 22001
- depth → 22002
- depthAck → 22003
- trade → 22004
- tradeAck → 22005
- unsubscribe → 22006
- unsubscribeAck → 22007
- tradePush → 22998
- depthPush → 22999

```json
{
  "cmd_id": 22004,
  "seq_id": 1,
  "trace": "<unique-id>",
  "data": {
    "symbol_list": [
      {
        "code": "BTCUSDT"
      }
    ]
  }
}
```
