/** 未展开的客户端环境变量占位符（如 `${env:ALLTICK_API_KEY}`）不能视为有效密钥。 */
function usableSecret(raw?: string) {
  const value = raw?.trim()
  if (!value || /^\$\{.+\}$/.test(value)) return undefined
  return value
}
export function credential() {
  return usableSecret(process.env.ALLTICK_API_KEY) || usableSecret(process.env.ALLTICK_API_TOKEN)
}
// SSE 返回 haltPeriod，NYSE 和 Nasdaq 返回交易所及复牌时间，Nasdaq 另有暂停阈值。
const fields = new Set(
  'code seq tick_time price volume turnover trade_direction bids asks kline_data kline_type timestamp open_price close_price high_price low_price board bps circulating_shares currency dividend_yield eps eps_ttm exchange hk_shares lot_size name_cn name_en name_hk symbol total_shares symbolName haltDate haltTime haltDateTime haltPeriod sourceExchange haltReason pauseThresholdPrice resumeDate resumeTime resumeDateTime publishDate'.split(
    ' ',
  ),
)
export function safeText(value: string) {
  for (const raw of [process.env.ALLTICK_API_KEY, process.env.ALLTICK_API_TOKEN]) {
    const key = raw?.trim()
    if (!key) continue
    for (const secret of [key, encodeURIComponent(key)]) {
      if (value === secret || (key.length >= 8 && value.toLowerCase().includes(secret.toLowerCase())))
        return '[redacted]'
    }
  }
  return /(?:token|x-api-key|authorization)["'\s]*[:=]/i.test(value) ? '[redacted]' : value
}
export function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 32) return '[depth-limit]'
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1))
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => fields.has(k))
        .map(([k, v]) => [k, sanitize(v, depth + 1)]),
    )
  return typeof value === 'string' ? safeText(value) : value
}
export function output(value: unknown): string {
  return JSON.stringify(value, (_, v) => (typeof v === 'string' ? safeText(v) : v))
}
