import { credential } from './redaction.js'
import { market } from './client.js'
import { spec } from './spec.js'

const legacy = spec.legacy.map((path) => path.split('/{')[0])
const stock = new RegExp('\\.(' + spec.routing.suffixes.join('|') + ')\\b', 'i')
const tradingStatusPrefix = /\/(?:quote-stock-b-api|quote-b-api|\{market\})\/v1\/trading-status\b/i
const pathKline = /\/v1\/kline\/([^\s"'`?#]+)/i

export async function verify(snippet = '', live = true) {
  const issues = new Set<string>()
  const rest = snippet.replace(/wss:\/\/[^\s"'`]+/gi, '')
  for (const [url] of rest.matchAll(/https?:\/\/[^\s"'\x60/]+/gi)) {
    if (URL.canParse(url) && new URL(url).origin === spec.origin) continue
    issues.add('Use HTTPS and the REST host ' + spec.origin + '.')
  }
  if (
    /[?&](?:token|api_key)\s*=/i.test(rest) ||
    /^\s*(?:token|api_key)\s*=\s*(?!\s|os\.(?:environ|getenv)|process\.env|import\.meta\.env)\S/im.test(rest)
  )
    issues.add('Use the REST authentication header.')
  if (
    /\b(?:NEXT_PUBLIC|VITE|REACT_APP)_ALLTICK_API_(?:KEY|TOKEN)\b/i.test(snippet) ||
    (/\bwindow\s*\.\s*fetch\s*\(/i.test(snippet) && /x-api-key/i.test(snippet))
  )
    issues.add(
      'Keep credentials on a trusted backend. Browser code and public environment variables expose them.',
    )
  if (/\bGET\b[^\n]*\/v1\/quote\b/i.test(rest)) issues.add(spec.errors[405])
  if (tradingStatusPrefix.test(rest))
    issues.add(
      'Trading status uses the root path /v1/trading-status/{exchange}/{page}/{size}. Remove the market prefix.',
    )
  if (/trading-status[^\n]*\?|\/api\/suspension/.test(rest)) issues.add(spec.errors[404])
  if (pathKline.test(rest))
    issues.add(
      'Prefer GET /{market}/v1/kline?query=<encodedJSON>. The path form GET /{market}/v1/kline/{encodedJSON} is also accepted but must URL-encode the JSON once.',
    )
  if (legacy.some((path) => new RegExp('(?<!/v1)' + path + '(?=[/?#\\s"\x27]|$)', 'i').test(rest)))
    issues.add('Migrate legacy paths to REST v1.')
  for (const [, count] of rest.matchAll(/query_kline_num["']?\s*[:=]\s*(\d+)/gi))
    if (Number(count) > spec.limits.bars) issues.add('Reduce the candle count.')
  // 批量请求按单个对象判断，避免把外汇周期误判为股票周期。
  for (const part of rest.split(/[{}]/)) {
    for (const [, raw] of part.matchAll(/kline_type["']?\s*[:=]\s*["']?([^\s,"'}\]]+)/gi)) {
      const type = Number(raw)
      if (!Object.values(spec.intervals).includes(type)) issues.add('Use an integer kline_type from 1 to 10.')
      else if (
        spec.stockUnsupportedIntervals.includes(type) &&
        (stock.test(part) || rest.includes(spec.routes.stock.http))
      )
        issues.add('Stocks do not support kline_type 6 (2h) or 7 (4h).')
    }
  }
  const configured = Boolean(credential())
  return {
    configured,
    issues: [...issues],
    ...(!configured
      ? {
          nextStep:
            'Register at https://alltick.co/register and set ALLTICK_API_KEY in the server environment.',
        }
      : {}),
    live: live && configured ? await market('quote', { symbols: ['AAPL.US'] }) : null,
  }
}
