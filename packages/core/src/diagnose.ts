import { spec } from './spec.js'
export function diagnose({
  httpStatus,
  ret,
  message = '',
}: {
  httpStatus?: number
  ret?: number
  message?: string
}) {
  const status = httpStatus && httpStatus !== 200 ? httpStatus : ret
  const reason =
    status === 429 || /rate limit|too frequent|too many|频繁/i.test(message)
      ? 'rate_limit'
      : /symbol|instrument|代码/i.test(message)
        ? 'symbol'
        : status === 401 || status === 403 || /unauth|invalid token|api key/i.test(message)
          ? 'authentication'
          : 'request'
  const advice =
    reason === 'rate_limit'
      ? spec.errors[429]
      : reason === 'symbol'
        ? 'Resolve the symbol and confirm its market and entitlement.'
        : reason === 'authentication'
          ? status === 403
            ? spec.errors[403]
            : spec.errors[401]
          : (spec.errors[String(status) as keyof typeof spec.errors] ??
            'Check the documented return code and contact support with a sanitized trace ID.')
  return { httpStatus, ret, reason, advice }
}
