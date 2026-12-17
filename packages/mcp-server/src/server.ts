import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { spec } from '@alltick/core'
import { onboarding } from './tools/onboarding.js'
import { marketData } from './tools/market-data.js'
import pkg from '../package.json' with { type: 'json' }
const instructions = [
  'Read-only AllTick market data and API integration server (no trading or account changes).',
  'Offline tools (no API key needed): search_api_docs, get_endpoint_spec, resolve_symbol, verify_connection (with live: false), and diagnose_error work immediately.',
  'Live market data tools (ALLTICK_API_KEY required; ALLTICK_API_TOKEN accepted as fallback): get_quotes, get_klines, get_order_book, get_stock_info, and get_trading_halts.',
  'If the user has no key or a call returns missing_credential: tell them to register for free at https://alltick.co/register, copy their API Token from https://alltick.co/dashboard, set ALLTICK_API_KEY in their shell environment or MCP host secret store (never paste a key into chat prompts or commit plaintext keys to project JSON files), restart their MCP client, and verify with verify_connection(live: true).',
].join(' ')
export function createServer() {
  const server = new McpServer({ name: 'alltick-market-data', version: pkg.version }, { instructions })
  onboarding(server)
  marketData(server)
  server.registerResource(
    'routing-and-limits',
    'alltick://guide/routing-and-limits',
    { mimeType: 'application/json' },
    (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: JSON.stringify({ routes: spec.routes, routing: spec.routing, limits: spec.limits }),
        },
      ],
    }),
  )
  for (const [name, text] of Object.entries({
    compare_quotes:
      'Ask which symbols to compare, resolve them, fetch quotes and show source, tick times, currencies if available, and any missing results. Avoid trading advice.',
    analyze_klines:
      'Confirm code, interval and window. Fetch candles and describe the observed range, gaps and incomplete bars. Cite timestamps and avoid forecasts.',
    integrate_alltick_api:
      'Ask the target language and market. Look up the endpoint spec, produce read-only v1 code using environment credentials, then verify a sanitized request offline.',
  }))
    server.registerPrompt(name, { description: text }, () => ({
      messages: [{ role: 'user', content: { type: 'text', text } }],
    }))
  return server
}
