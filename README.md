# AllTick AI

One Agent Skill and a local stdio MCP server for [AllTick](https://alltick.co/) market data. Generate REST v1 and WebSocket integrations, resolve symbols, inspect API errors and verify read-only data. No trading, account mutations or public listener.

Both entry points use the same TypeScript core and [API contract](spec/alltick-api.json). The bundled CLI and the local MCP server require **Node.js ≥ 22.4.0** (fetch and WebSocket). The external `npx skills` installer requires **Node.js ≥ 22.20.0**. Offline lookup works without credentials.

## Install the skill

~~~sh
npx skills add AllTick-Official/alltick-ai --skill alltick-market-data
~~~

For Claude Code, run these slash commands inside the client.

~~~text
/plugin marketplace add AllTick-Official/alltick-ai
/plugin install alltick-market-data@alltick-official
~~~

Or unpack the [release ZIP](https://github.com/AllTick-Official/alltick-ai/releases/latest/download/alltick-market-data.zip) into your skills directory. Verify its SHA-256 against skills.json from the same release. Inside the skill folder, no npm install is needed.

~~~sh
node scripts/alltick.mjs resolve 腾讯 Apple EUR/USD
node scripts/alltick.mjs verify --offline
node scripts/alltick.mjs quote AAPL.US 700.HK
node scripts/alltick.mjs kline EURUSD --interval 1h --limit 3
node scripts/alltick.mjs batch-kline AAPL.US:1d,700.HK:1d
node scripts/alltick.mjs depth AAPL.US
node scripts/alltick.mjs stock-info 700.HK
node scripts/alltick.mjs halts --exchange nasdaq --page 1 --size 2
node scripts/alltick.mjs stream BTCUSDT --channel trade --seconds 4 --max-events 5
~~~

## Connect an MCP client

### Local checkout

Before publication, use the checked-out code. From the repository root run

~~~sh
npm ci
npm run build:release
node packages/mcp-server/dist/index.js --help
node -p "require('node:path').resolve('packages/mcp-server/dist/index.js')"
~~~

In any client example below, set command to `node` and replace the entire args array with the single absolute path printed by the last command. Keep the environment references unchanged. This runs the local build directly, even when npm cannot resolve the package.

### Published package

The npx commands, generated init entries and manual examples below require a published npm package. The server waits for MCP messages on stdin.

~~~sh
npx -y alltick-mcp-server
~~~

The local process reads `ALLTICK_API_KEY` from the environment for live calls; `ALLTICK_API_TOKEN` is also accepted when the primary variable is absent. For live market-data queries, the credential is sent only to AllTick over HTTPS in the `X-API-Key` header, or over WSS in the `token` query parameter. Never pass a key on the command line or include it in a prompt. Restart GUI clients after changing their environment.

Requests sharing one credential are serialized inside a single process with a fixed throttle: 1100 ms between ordinary calls and 60000 ms between trading-status calls, with at most 20 symbols per request and 500 bars per candle call. Your actual quota and concurrency follow your account plan.

Preview additions from your project root. Substitute cursor, vscode, claude or codex. Only --yes writes. Existing AllTick entries are protected. Cursor, VS Code and Claude configs are project-local. Codex uses the user's home directory.

~~~sh
npx -y alltick-mcp-server init --client cursor --dry-run
npx -y alltick-mcp-server init --client cursor --yes
~~~

For manual setup merge the relevant entry. Keep environment variable placeholders exactly as shown. Never substitute a plaintext credential. For offline-only clients you may omit the env block.

### Cursor · .cursor/mcp.json

~~~json
{"mcpServers":{"alltick":{"command":"npx","args":["-y","alltick-mcp-server"],"env":{"ALLTICK_API_KEY":"${env:ALLTICK_API_KEY}"}}}}
~~~

### VS Code · .vscode/mcp.json

~~~json
{"servers":{"alltick":{"type":"stdio","command":"npx","args":["-y","alltick-mcp-server"],"env":{"ALLTICK_API_KEY":"${env:ALLTICK_API_KEY}"}}}}
~~~

### Claude Code · .mcp.json

~~~json
{"mcpServers":{"alltick":{"type":"stdio","command":"npx","args":["-y","alltick-mcp-server"],"env":{"ALLTICK_API_KEY":"${ALLTICK_API_KEY:-}"}}}}
~~~

### Codex · ~/.codex/config.toml

~~~toml
[mcp_servers.alltick]
command = "npx"
args = ["-y", "alltick-mcp-server"]
env_vars = ["ALLTICK_API_KEY"]
~~~

## What to ask

- “Resolve 腾讯 and Apple, then compare their last reported trades with timestamps.”
- “Generate a Go client for EURUSD candles. Check the request offline.”
- “Inspect the first two Nasdaq halt records. Preserve missing resumption times.”

## MCP resources and prompts

The server registers one MCP Resource and three MCP Prompts.

- Resource `alltick://guide/routing-and-limits` — JSON with the stock/non-stock routes, symbol routing rules and rate/size limits.
- Prompt `compare_quotes` — asks which symbols to compare, resolves them, fetches quotes and reports source, tick times, currencies and missing results.
- Prompt `analyze_klines` — confirms code, interval and window, fetches candles and describes the observed range, gaps and incomplete bars.
- Prompt `integrate_alltick_api` — asks for a target language and market, looks up the endpoint spec, produces read-only v1 code with environment credentials and verifies a sanitized request offline.

[Tool inputs and prompts](packages/mcp-server/README.md) · [Skill guide](skills/alltick-market-data/SKILL.md) · [Integration recipes](skills/alltick-market-data/references/integration-recipes.md) · [Index catalog](https://alltick.co/indices/instruments)

Live results identify the source and fetch time separately from exchange timestamps. Trace IDs may be null. Empty arrays and missing symbols are meaningful. Check coverage and delays for your plan. The client serializes requests per credential within each process. Trading status allows one request per minute across exchanges. Later calls queue, so allow enough time in your MCP client. Coordinate rates separately across processes.

## Develop and verify

Use Node 22.4+ and a system zip command. From the repository root run

~~~sh
npm ci
npm run build:release
npm run check
npm run typecheck
npm test
npm pack --dry-run --workspace alltick-mcp-server
node packages/mcp-server/dist/index.js --help
~~~

Running npm test after npm ci also builds the artifacts automatically. Edit spec/alltick-api.json and run npm run generate to refresh generated references. Rebuild and commit the standalone CLI with any core changes. The build writes the ZIP, skills.json and both LLM reference files under dist/. Run npm run smoke only with an authorized live credential in the environment. This consumes API quota.

For releases align package, registry and marketplace versions, configure npm trusted publishing for release.yml and push the matching v-prefixed tag. The workflow publishes the npm package and GitHub assets. MCP Registry submission and domain verification are separate.

MIT applies to the software. Market data usage remains subject to provider terms.
