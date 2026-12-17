<div align="center">
  <a href="https://alltick.co/ai">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://alltick.co/images/logo-dark.png" />
      <img alt="AllTick" src="https://alltick.co/images/logo.png" height="32" />
    </picture>
  </a>

  <h1>AllTick AI</h1>

  <p>
    Official Agent Skill and local read-only stdio MCP server for <a href="https://alltick.co/">AllTick</a> market data.<br />
    Generate verified REST v1 &amp; WebSocket integrations, resolve symbols, diagnose errors, and inspect live market data.
  </p>

  <p>
    <a href="https://www.npmjs.com/package/alltick-mcp-server"><img src="https://img.shields.io/npm/v/alltick-mcp-server?style=flat-square&color=2563EB" alt="npm version" /></a>
    <img src="https://img.shields.io/badge/Node.js-%E2%89%A522.4.0-339933?style=flat-square" alt="Node.js >= 22.4.0" />
    <img src="https://img.shields.io/badge/Mode-Read--Only-2563EB?style=flat-square" alt="Read-Only" />
    <img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" />
  </p>

  <p>
    <a href="https://glama.ai/mcp/servers/AllTick-Official/alltick-ai">
      <img width="380" height="200" src="https://glama.ai/mcp/servers/AllTick-Official/alltick-ai/badge" alt="AllTick Market Data MCP server on Glama" />
    </a>
  </p>

  <p>
    <a href="https://alltick.co/ai"><strong>AllTick AI Hub</strong></a> ·
    <a href="https://alltick.co/apis/en">API Docs</a> ·
    <a href="https://alltick.co/register">Get Free API Key</a> ·
    <a href="https://glama.ai/mcp/servers/AllTick-Official/alltick-ai">Glama Listing</a> ·
    <a href="https://www.skills.sh/alltick-official/alltick-ai/alltick-market-data">skills.sh</a> ·
    <a href="packages/mcp-server/README.md">MCP Package Docs</a> ·
    <a href="skills/alltick-market-data/SKILL.md">SKILL.md</a>
  </p>
</div>

## What's Inside

Both entry points share the same TypeScript core and machine-readable [API contract](spec/alltick-api.json). Offline lookup and static code verification work without an API key; no trading, order execution, or account mutations are supported.

| Component | Best For | Install / Run | Node.js |
| --- | --- | --- | --- |
| **Agent Skill** (`alltick-market-data`) | Writing REST v1 &amp; WebSocket code in coding agents + bounded CLI streaming | `npx skills add AllTick-Official/alltick-ai --skill alltick-market-data` | `≥ 22.20` for `npx skills`; `≥ 22.4` for CLI |
| **Local MCP Server** (`alltick-mcp-server`) | Calling 10 read-only tools directly inside MCP-compatible AI clients | `npx -y alltick-mcp-server init --client cursor --yes` | `≥ 22.4.0` |

## Quick Start

### Step 1. Install the Agent Skill or Local MCP

#### Option A — Agent Skill (`alltick-market-data`)

Works with Cursor, Claude Code, Codex, Antigravity, Windsurf, GitHub Copilot, Gemini CLI, OpenCode, OpenClaw, Hermes, and 30+ `SKILL.md`-compatible agents:

```sh
npx skills add AllTick-Official/alltick-ai --skill alltick-market-data
```

**Claude Code Marketplace** (run inside Claude Code):

```text
/plugin marketplace add AllTick-Official/alltick-ai
/plugin install alltick-market-data@alltick-official
```

**Manual Release ZIP**: Download [`alltick-market-data.zip`](https://github.com/AllTick-Official/alltick-ai/releases/latest/download/alltick-market-data.zip) and verify its SHA-256 against `skills.json` from the same release. The bundled CLI has zero runtime dependencies (`npm install` is not required inside the skill folder).

<details>
<summary><strong>Bundled Skill CLI commands (zero dependencies)</strong></summary>

```sh
node scripts/alltick.mjs resolve 腾讯 Apple EUR/USD
node scripts/alltick.mjs verify --offline
node scripts/alltick.mjs quote AAPL.US 700.HK
node scripts/alltick.mjs kline EURUSD --interval 1h --limit 3
node scripts/alltick.mjs batch-kline AAPL.US:1d,700.HK:1d
node scripts/alltick.mjs depth AAPL.US
node scripts/alltick.mjs stock-info 700.HK
node scripts/alltick.mjs halts --exchange nasdaq --page 1 --size 2
node scripts/alltick.mjs stream BTCUSDT --channel trade --seconds 4 --max-events 5
```

</details>

#### Option B — Local MCP Server (`alltick-mcp-server`)

Use the built-in initializer from your project root to preview and atomically merge the MCP entry (supports `cursor`, `claude`, `vscode`, `codex`):

```sh
# 1. Preview the exact diff without modifying files
npx -y alltick-mcp-server init --client cursor --dry-run

# 2. Write the config atomically (never overwrites an existing alltick entry)
npx -y alltick-mcp-server init --client cursor --yes
```

Cursor, VS Code, and Claude Code configs are project-local; Codex writes to `~/.codex/config.toml`.

### Manual Configuration

Keep environment variable placeholders exactly as shown—never hardcode or commit a plaintext API key into `mcp.json`. For offline-only usage (5 setup/diagnostic tools), omit the `env` block.

<details open>
<summary><strong>Cursor</strong> · <code>.cursor/mcp.json</code></summary>

```json
{
  "mcpServers": {
    "alltick": {
      "command": "npx",
      "args": ["-y", "alltick-mcp-server"],
      "env": {
        "ALLTICK_API_KEY": "${env:ALLTICK_API_KEY}"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>VS Code</strong> · <code>.vscode/mcp.json</code></summary>

```json
{
  "servers": {
    "alltick": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "alltick-mcp-server"],
      "env": {
        "ALLTICK_API_KEY": "${env:ALLTICK_API_KEY}"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>Claude Code</strong> · <code>.mcp.json</code></summary>

```json
{
  "mcpServers": {
    "alltick": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "alltick-mcp-server"],
      "env": {
        "ALLTICK_API_KEY": "${ALLTICK_API_KEY:-}"
      }
    }
  }
}
```

</details>

<details>
<summary><strong>Codex</strong> · <code>~/.codex/config.toml</code></summary>

```toml
[mcp_servers.alltick]
command = "npx"
args = ["-y", "alltick-mcp-server"]
env_vars = ["ALLTICK_API_KEY"]
```

</details>

<details>
<summary><strong>Other MCP Clients</strong> (Antigravity, Windsurf, Claude Desktop, OpenClaw, Hermes, Cline)</summary>

Omit `"env"` for keyless offline tools or to inherit `ALLTICK_API_KEY` from the host process environment; if your client requires explicit env syntax, use its host-specific placeholder (never a plaintext key):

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

</details>

### Step 2. Get a free API key (optional for offline tools)

All 5 offline tools (API docs, endpoint specs, symbol resolution, static verification, error diagnosis) work immediately with no key.

To unlock live quotes, candles, order books, stock info, trading halts, and WebSocket sampling:

1. Register free at **[alltick.co/register](https://alltick.co/register)** and create an API token in `/dashboard`.
2. Export `ALLTICK_API_KEY` in your shell profile (`~/.zshrc` or `~/.bashrc`) or your MCP host's secret manager:

```sh
export ALLTICK_API_KEY="your-api-key"
```

Never hardcode a plaintext key in a repository `mcp.json`, CLI argument, or chat prompt. Existing setups using `ALLTICK_API_TOKEN` continue to work as fallback.

### Step 3. Restart &amp; verify

Restart your MCP client so it loads the new config and environment variable, then verify:

- **MCP clients**: ask your assistant to call `verify_connection` with `{"live": false}` (offline check) or `{"live": true}` (fetches one live `AAPL.US` quote).
- **Agent Skill CLI** (from the skill directory):

```sh
node scripts/alltick.mjs verify --offline   # Offline check (no key required)
node scripts/alltick.mjs verify             # Live check (uses ALLTICK_API_KEY)
```

## MCP Tools, Resource &amp; Prompts

### Offline Setup &amp; Diagnostics (5 tools · No API Key Required)

| Tool | Purpose | Example Input |
| --- | --- | --- |
| `search_api_docs` | Search REST v1 &amp; WebSocket docs by keyword (EN / 中文) | `{"query":"depth"}` |
| `get_endpoint_spec` | Fetch exact route, method, headers, limits &amp; minimal schema | `{"endpoint":"batch-kline"}` |
| `resolve_symbol` | Map Chinese/English aliases to canonical codes &amp; gateway routes | `{"symbol":"腾讯"}` |
| `verify_connection` | Static code/request check (`live:false` default); single live probe when `live:true` | `{"live":false,"snippet":"GET /quote-b-api/v1/quote"}` |
| `diagnose_error` | Explain HTTP status codes, gateway `ret` codes, or sanitized errors | `{"httpStatus":405}` |

### Read-Only Live Market Data (5 tools · `ALLTICK_API_KEY`)

| Tool | Purpose | Example Input |
| --- | --- | --- |
| `get_quotes` | Batch latest trade prices across mixed stock &amp; non-stock markets | `{"symbols":["AAPL.US","700.HK"]}` |
| `get_klines` | Historical candles (`single`, up to 500 bars) or latest 2 bars (`batch`) | `{"mode":"single","symbol":"EURUSD","interval":"1h","limit":3}` |
| `get_order_book` | Latest order book bids &amp; asks | `{"symbols":["AAPL.US"]}` |
| `get_stock_info` | Equity reference fields (exchange, currency, lot size) | `{"symbols":["700.HK"]}` |
| `get_trading_halts` | Exchange trading halts &amp; suspensions (`sse`, `nyse`, `nasdaq`) | `{"exchange":"nasdaq","page":1,"size":2}` |

### Resource &amp; Prompts

- **Resource** `alltick://guide/routing-and-limits` — Machine-readable JSON with gateway routes, symbol routing rules, and rate/size limits.
- **Prompt** `compare_quotes` — Resolve symbols, fetch quotes, and report source, tick times, currencies, and missing codes.
- **Prompt** `analyze_klines` — Confirm code/interval/window, fetch candles, and summarize range, gaps, and incomplete bars.
- **Prompt** `integrate_alltick_api` — Look up the v1 spec, generate read-only integration code, and verify a sanitized request offline.

## Example Prompts

- “Resolve 腾讯 and Apple, then compare their last reported trades with timestamps.”
- “Generate a Go client for EURUSD candles and verify the request offline.”
- “Inspect the first two Nasdaq halt records and preserve missing resumption times.”

## Security, Credentials &amp; Rate Limits

- **Credentials**: The local process reads `ALLTICK_API_KEY` from your environment (`ALLTICK_API_TOKEN` is accepted as fallback). Live requests send the key only to AllTick over HTTPS (`X-API-Key` header) or WSS (`token` query parameter). Never pass a key in CLI arguments, prompts, or committed configs.
- **Per-process pacing**: Requests sharing one credential are serialized inside a single process (`1100 ms` between ordinary calls; `60000 ms` between trading-status calls), capped at `20` symbols per request and `500` bars per candle call. Actual quota and concurrency follow your AllTick account plan.
- **Data fidelity**: Live results report source and fetch time separately from exchange timestamps. Trace IDs may be `null`; empty arrays and missing symbols are preserved verbatim.
- **Streaming**: Bounded WebSocket sampling (`≤ 30s` or `≤ 100` events) is provided in the [Agent Skill](skills/alltick-market-data/SKILL.md), keeping the MCP server strictly request/response.

## Local Development &amp; Verification

Requires Node.js `≥ 22.4.0` and a system `zip` binary:

```sh
npm ci
npm run build:release
npm run check
npm run typecheck
npm test
npm pack --dry-run --workspace alltick-mcp-server
```

<details>
<summary><strong>Run from a local checkout before npm publication</strong></summary>

From the repository root, run `npm ci && npm run build:release` and print the entry path:

```sh
node -p "require('node:path').resolve('packages/mcp-server/dist/index.js')"
```

In any client config above, set `"command"` to `"node"` and replace `"args"` with `["<printed-absolute-path>"]` while keeping the environment references unchanged.

</details>

Edit [`spec/alltick-api.json`](spec/alltick-api.json) and run `npm run generate` to refresh generated references and LLM files (`dist/alltick-market-data.zip`, `dist/skills.json`, `dist/llms*.txt`). Run `npm run smoke` only with an authorized live `ALLTICK_API_KEY` (consumes API quota).

For releases, align versions across `package.json`, `packages/core/package.json`, `packages/mcp-server/package.json`, `packages/mcp-server/server.json`, `.claude-plugin/marketplace.json`, and `.claude-plugin/plugin.json`, configure npm trusted publishing for `.github/workflows/release.yml`, and push the matching `v*` tag. MCP Registry submission and domain verification are handled separately.

**Further reading**: [MCP Package README](packages/mcp-server/README.md) · [SKILL.md](skills/alltick-market-data/SKILL.md) · [Integration Recipes](skills/alltick-market-data/references/integration-recipes.md) · [Index Catalog](https://alltick.co/indices/instruments)

## License

MIT applies to the software. Market data usage remains subject to AllTick terms of service.
