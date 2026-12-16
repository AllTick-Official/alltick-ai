# alltick-mcp-server

Read-only [AllTick](https://alltick.co/) market data and integration assistance over local MCP stdio. Requires Node.js 22.4.0 or newer. The package includes the shared client and API specification.

Before publication run `npm ci && npm run build:release` from the repository root. Use `node` as the client command with the absolute path of `packages/mcp-server/dist/index.js` as its only argument. Keep credentials in your environment.

The following npx commands and init entries require the published npm package.

~~~sh
npx -y alltick-mcp-server --help
npx -y alltick-mcp-server init --client cursor --dry-run
npx -y alltick-mcp-server init --client cursor --yes
~~~

Choose cursor, claude, vscode or codex. The default init action previews an addition without printing existing config. To run directly, set the client command to npx and arguments to ["-y","alltick-mcp-server"]. See [client examples](https://github.com/AllTick-Official/alltick-ai#connect-an-mcp-client).

Pass ALLTICK_API_KEY from a trusted environment for live calls. ALLTICK_API_TOKEN is a fallback. Never paste secrets into prompts, request arguments or configuration files.

| Tool | Example input |
| --- | --- |
| search_api_docs | `{"query":"depth"}` |
| get_endpoint_spec | `{"endpoint":"batch-kline"}` |
| resolve_symbol | `{"symbol":"腾讯"}` |
| verify_connection | `{"live":false,"snippet":"GET /quote-b-api/v1/quote"}` |
| diagnose_error | `{"httpStatus":405}` |
| get_quotes | `{"symbols":["AAPL.US","700.HK"]}` |
| get_klines | `{"mode":"single","symbol":"EURUSD","interval":"1h","limit":3}` |
| get_klines | `{"mode":"batch","items":[{"code":"AAPL.US","interval":"1d"}]}` |
| get_order_book | `{"symbols":["AAPL.US"]}` |
| get_stock_info | `{"symbols":["700.HK"]}` |
| get_trading_halts | `{"exchange":"nasdaq","page":1,"size":2}` |

The first five tools work offline. Setting live to true on verify_connection makes one quote request if configured. Other tools require a key. Mixed markets can return multiple results. Check errors and missing codes before interpreting rows. Empty books, stale trades and missing trace IDs are possible.

Read alltick://guide/routing-and-limits or invoke compare_quotes, analyze_klines or integrate_alltick_api. Streaming is available separately in the [Agent Skill](https://github.com/AllTick-Official/alltick-ai/tree/main/skills/alltick-market-data).

MIT
