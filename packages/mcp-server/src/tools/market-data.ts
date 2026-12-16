import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { market, spec, type Interval } from '@alltick/core'
import { annotations, result } from './common.js'
export function marketData(server: McpServer) {
  const code = z.string().trim().min(1).max(80)
  const symbols = z.array(code).min(1).max(spec.limits.symbols)
  const interval = z.enum(Object.keys(spec.intervals) as Interval[])
  for (const [tool, endpoint] of [
    ['get_quotes', 'quote'],
    ['get_order_book', 'depth'],
    ['get_stock_info', 'stock-info'],
  ] as const) {
    server.registerTool(
      tool,
      {
        description: spec.endpoints[endpoint].description,
        annotations: annotations(true),
        inputSchema: { symbols },
      },
      (args) => result(() => market(endpoint, args)),
    )
  }
  server.registerTool(
    'get_klines',
    {
      description:
        'Single uses symbol and optional interval, limit and end. Batch uses items [{code, interval}] for two bars each.',
      annotations: annotations(true),
      inputSchema: {
        mode: z.enum(['single', 'batch']),
        symbol: code.optional(),
        interval: interval.optional(),
        limit: z.number().int().positive().max(spec.limits.bars).optional(),
        end: z.number().int().nonnegative().optional(),
        items: z.array(z.object({ code, interval })).min(1).max(spec.limits.symbols).optional(),
      },
    },
    ({ mode, symbol, interval, limit, end, items }) =>
      result(() => {
        if (mode === 'single' && symbol && !items)
          return market('kline', { symbols: [symbol], interval, limit, end })
        if (mode === 'batch' && items && !symbol && !interval && limit === undefined && end === undefined)
          return market('batch-kline', { items })
        throw new Error()
      }),
  )
  server.registerTool(
    'get_trading_halts',
    {
      description: spec.endpoints.halts.description,
      annotations: annotations(true),
      inputSchema: {
        exchange: z.enum(spec.exchanges),
        page: z.number().int().positive().default(1),
        size: z.number().int().positive().default(10),
      },
    },
    (args) => result(() => market('halts', args)),
  )
}
