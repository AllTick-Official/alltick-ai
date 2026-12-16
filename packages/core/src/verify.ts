import { credential } from './redaction.js'
import { market } from './client.js'
import { spec } from './spec.js'
export async function verify(snippet = '', live = true) {
  const issues: string[] = []
  if (/(?:token|api_key)\s*=/i.test(snippet) && !snippet.includes('wss://'))
    issues.push('Use the REST authentication header.')
  if (/\bGET\b[^\n]*\/v1\/quote\b/i.test(snippet)) issues.push(spec.errors[405])
  if (/trading-status[^\n]*\?|\/api\/suspension/.test(snippet)) issues.push(spec.errors[404])
  if (/\/(trade-tick|depth-tick|static_info)\b/.test(snippet)) issues.push('Migrate legacy paths to REST v1.')
  const count = /query_kline_num["']?\s*:\s*(\d+)/.exec(snippet)?.[1]
  if (count && Number(count) > spec.limits.bars) issues.push('Reduce the candle count.')
  const configured = Boolean(credential())
  return {
    configured,
    issues,
    live: live && configured ? await market('quote', { symbols: ['AAPL.US'] }) : null,
  }
}
