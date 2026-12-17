import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { market, spec, type Interval } from '@alltick/core'
import { annotations, result } from './common.js'
const keyNote = 'Requires ALLTICK_API_KEY (free at https://alltick.co/register).'
const liveDescription = (description: string) => description.replace(/\.?$/, '. ') + keyNote
export function marketData(server: McpServer) {
  const code = z.string().trim().min(1).regex(/\S/).max(80)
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
        description: liveDescription(spec.endpoints[endpoint].description),
        annotations: annotations(true),
        inputSchema: { symbols },
      },
      (args) => result(() => market(endpoint, args)),
    )
  }
  const single = z.strictObject({
    mode: z.literal('single'),
    symbol: code,
    interval: interval.optional(),
    limit: z.number().int().positive().max(spec.limits.bars).optional(),
    end: z.number().int().nonnegative().optional(),
  })
  const batch = z.strictObject({
    mode: z.literal('batch'),
    items: z.array(z.strictObject({ code, interval })).min(1).max(spec.limits.symbols),
  })
  const modes = z.discriminatedUnion('mode', [single, batch])
  // MCP 要求根节点为 object，同时让发现工具的客户端能校验两种互斥模式。
  const inputSchema = z
    .strictObject({ ...single.partial().shape, ...batch.partial().shape, mode: z.enum(['single', 'batch']) })
    .refine((args) => modes.safeParse(args).success, 'Supply symbol for single or nonempty items for batch.')
    .meta({
      oneOf: [single, batch].map((schema) => {
        const { $schema, ...branch } = z.toJSONSchema(schema, { target: 'draft-7', io: 'input' })
        return branch
      }),
    })
  server.registerTool(
    'get_klines',
    {
      description: liveDescription(
        'Single uses symbol and optional interval, limit and end. Batch uses items [{code, interval}] for two bars each.',
      ),
      annotations: annotations(true),
      inputSchema,
    },
    (args) =>
      result(() => {
        const parsed = modes.parse(args)
        if (parsed.mode === 'batch') return market('batch-kline', { items: parsed.items })
        const { symbol, interval, limit, end } = parsed
        return market('kline', { symbols: [symbol], interval, limit, end })
      }),
  )
  server.registerTool(
    'get_trading_halts',
    {
      description: liveDescription(spec.endpoints.halts.description),
      annotations: annotations(true),
      inputSchema: {
        exchange: z.enum(spec.exchanges),
        page: z.number().int().positive().max(spec.limits.haltMaxPage).default(1),
        size: z.number().int().positive().max(spec.limits.haltMaxSize).default(10),
      },
    },
    (args) => result(() => market('halts', args)),
  )
}
