import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { spec } from '@alltick/core'
import { onboarding } from './tools/onboarding.js'
import { marketData } from './tools/market-data.js'
import pkg from '../package.json' with { type: 'json' }
export function createServer() {
  const server = new McpServer({ name: 'alltick-market-data', version: pkg.version })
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
