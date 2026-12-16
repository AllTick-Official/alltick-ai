export function credential() {
  return process.env.ALLTICK_API_KEY?.trim() || process.env.ALLTICK_API_TOKEN?.trim()
}
const fields = new Set(
  'code seq tick_time price volume turnover trade_direction bids asks kline_data kline_type timestamp open_price close_price high_price low_price board bps circulating_shares currency dividend_yield eps eps_ttm exchange hk_shares lot_size name_cn name_en name_hk symbol total_shares symbolName haltDate haltTime sourceExchange haltReason pauseThresholdPrice resumeDate resumeTime resumeDateTime publishDate'.split(
    ' ',
  ),
)
export function safeText(value: string) {
  for (const key of [process.env.ALLTICK_API_KEY, process.env.ALLTICK_API_TOKEN]) {
    if (
      key?.trim() &&
      (value.toLowerCase().includes(key.trim().toLowerCase()) ||
        value.toLowerCase().includes(encodeURIComponent(key.trim()).toLowerCase()))
    )
      return '[redacted]'
  }
  return /(?:token|x-api-key|authorization)["'\s]*[:=]/i.test(value) ? '[redacted]' : value
}
export function sanitize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitize)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => fields.has(k))
        .map(([k, v]) => [k, sanitize(v)]),
    )
  return typeof value === 'string' ? safeText(value) : value
}
export function output(value: unknown): string {
  return JSON.stringify(value, (_, v) => (typeof v === 'string' ? safeText(v) : v))
}
