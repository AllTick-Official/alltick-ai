<p>
  <a href="https://alltick.co/ai">
    <img src="https://alltick.co/images/logo.png" alt="AllTick" height="28" />
  </a>
</p>

# alltick-mcp-server

Official read-only [AllTick](https://alltick.co/) market data and API integration assistant over local MCP stdio. Bundles the shared TypeScript client and verified REST v1 / WebSocket contract with zero trading or account mutation capabilities.

**[AllTick AI Hub](https://alltick.co/ai)** · **[API Docs](https://alltick.co/apis/en)** · **[GitHub Repository](https://github.com/AllTick-Official/alltick-ai)** · **[Get Free API Key](https://alltick.co/register)**

- **Runtime**: Node.js `≥ 22.4.0` (the optional external `npx skills` CLI for installing the companion Agent Skill requires Node.js `≥ 22.20.0`).
- **Transport**: Local stdio (`npx -y alltick-mcp-server`).

## Quick Start

Configure supported clients from your project root (`cursor`, `claude`, `vscode`, or `codex`):

```sh
# Preview config changes without writing files
npx -y alltick-mcp-server init --client cursor --dry-run

# Write config atomically (protects existing AllTick entries)
npx -y alltick-mcp-server init --client cursor --yes
```

Restart your client after updating the config. For **other stdio MCP clients** (Antigravity, Windsurf, Claude Desktop, OpenClaw, Hermes, Cline), add the minimal server entry below—offline tools work immediately without an `env` block, and live tools inherit `ALLTICK_API_KEY` from the host environment:

```json
{
  "mcpServers": {
    "alltick": {
      "command": "npx",
      "args": ["-y", "alltick-mcp-server"]
    }
  }
}
```

See all per-client config templates (Cursor, VS Code, Claude Code, Codex) in the [GitHub README](https://github.com/AllTick-Official/alltick-ai#2-connect-local-mcp-stdio).

## Tools (10 Read-Only)

### Offline Setup &amp; Diagnostics (5 tools · No API Key Required)

| Tool | Example Input |
| --- | --- |
| `search_api_docs` | `{"query":"depth"}` |
| `get_endpoint_spec` | `{"endpoint":"batch-kline"}` |
| `resolve_symbol` | `{"symbol":"腾讯"}` |
| `verify_connection` | `{"live":false,"snippet":"GET /quote-b-api/v1/quote"}` |
| `diagnose_error` | `{"httpStatus":405}` |

### Live Market Data (5 tools · `ALLTICK_API_KEY`)

| Tool | Example Input |
| --- | --- |
| `get_quotes` | `{"symbols":["AAPL.US","700.HK"]}` |
| `get_klines` (single) | `{"mode":"single","symbol":"EURUSD","interval":"1h","limit":3}` |
| `get_klines` (batch) | `{"mode":"batch","items":[{"code":"AAPL.US","interval":"1d"}]}` |
| `get_order_book` | `{"symbols":["AAPL.US"]}` |
| `get_stock_info` | `{"symbols":["700.HK"]}` |
| `get_trading_halts` | `{"exchange":"nasdaq","page":1,"size":2}` |

Setting `"live": true` on `verify_connection` performs one read-only quote check when a key is configured. Mixed-market queries may return partitioned results; always inspect `errors` and `missing` codes, and treat empty books, stale off-session trades, and `null` trace IDs as valid upstream states.

## Resource &amp; Prompts

- **Resource** `alltick://guide/routing-and-limits` — JSON covering stock vs non-stock routes, symbol routing rules, and rate/size limits.
- **Prompt** `compare_quotes` — Resolve symbols, fetch quotes, and report source, tick times, currencies, and missing results.
- **Prompt** `analyze_klines` — Fetch candles for a confirmed code, interval, and window, summarizing range, gaps, and incomplete bars.
- **Prompt** `integrate_alltick_api` — Produce read-only REST v1 integration code for a target language and market, then verify a sanitized request offline.

## Credentials, Security &amp; Rate Limits

- **Environment-only auth**: Reads `ALLTICK_API_KEY` from the local environment (`ALLTICK_API_TOKEN` accepted as fallback). Never paste secrets into prompts, tool arguments, or committed config files.
- **Scoped transmission**: Live requests send credentials only to AllTick over HTTPS (`X-API-Key` header) or WSS (`token` query parameter).
- **Per-process pacing**: Calls sharing one credential serialize inside a single process (`1100 ms` between ordinary calls; `60000 ms` between trading-status calls), capped at `20` symbols per request and `500` bars per candle call. Account-level quotas follow your AllTick plan.

## Companion Agent Skill &amp; Local Build

- Need multi-language code templates and bounded WebSocket streaming (`≤ 30s` / `≤ 100` events)? Install the companion [AllTick Agent Skill](https://github.com/AllTick-Official/alltick-ai/tree/main/skills/alltick-market-data): `npx skills add AllTick-Official/alltick-ai --skill alltick-market-data`.
- Running from a local checkout of `AllTick-Official/alltick-ai`? Build with `npm ci && npm run build:release` from the repo root, then point your client command to `node` with the absolute path to `packages/mcp-server/dist/index.js`.

## License

MIT
