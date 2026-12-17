import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { search, lookup, resolveSymbol, verify, diagnose, spec, type Endpoint } from '@alltick/core'
import { annotations, result } from './common.js'
export function onboarding(server: McpServer) {
  server.registerTool(
    'search_api_docs',
    {
      description: 'Search offline AllTick endpoint and protocol notes.',
      annotations: annotations(),
      inputSchema: { query: z.string().trim().min(1).max(200) },
    },
    ({ query }) => result(() => search(query)),
  )
  server.registerTool(
    'get_endpoint_spec',
    {
      description: 'Look up a REST v1 endpoint.',
      annotations: annotations(),
      inputSchema: { endpoint: z.enum(Object.keys(spec.endpoints) as Endpoint[]) },
    },
    ({ endpoint }) => result(() => lookup(endpoint)),
  )
  server.registerTool(
    'resolve_symbol',
    {
      description: 'Normalize a code or alias and select a route offline.',
      annotations: annotations(),
      inputSchema: { symbol: z.string().trim().min(1).regex(/\S/).max(80) },
    },
    ({ symbol }) => result(() => resolveSymbol(symbol)),
  )
  server.registerTool(
    'verify_connection',
    {
      description:
        'Check sanitized code offline (live: false, no key needed) or verify one live AAPL.US quote (live: true, requires ALLTICK_API_KEY).',
      annotations: annotations(true),
      inputSchema: { snippet: z.string().max(16000).optional(), live: z.boolean().default(false) },
    },
    ({ snippet, live }) => result(() => verify(snippet, live)),
  )
  server.registerTool(
    'diagnose_error',
    {
      description: 'Explain an HTTP status, ret code or sanitized error locally. Omit credentials.',
      annotations: annotations(),
      inputSchema: {
        httpStatus: z.number().int().optional(),
        ret: z.number().int().optional(),
        message: z.string().max(2048).optional(),
      },
    },
    (args) => result(() => diagnose(args)),
  )
}
