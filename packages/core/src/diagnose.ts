import { spec } from './spec.js'

function classify(status: number | undefined, message: string) {
  switch (status) {
    case 600:
    case 604:
      return 'symbol'
    case 603:
      return 'plan_limit'
    case 401:
    case 403:
      return 'authentication'
    case 429:
    case 605:
    case 606:
      return 'rate_limit'
    case 402:
    case 601:
      return 'request'
  }
  if (/rate limit|too frequent|too many|频繁/i.test(message)) return 'rate_limit'
  if (/symbol|instrument|code invalid|code unauthorized|代码/i.test(message)) return 'symbol'
  if (/unauth|invalid token|api key/i.test(message)) return 'authentication'
  return 'request'
}

export function diagnose({
  httpStatus,
  ret,
  message = '',
}: {
  httpStatus?: number
  ret?: number
  message?: string
}) {
  const status =
    httpStatus && httpStatus !== 200 && !(httpStatus === 400 && ret && ret >= 600) ? httpStatus : ret
  const reason = classify(status, message)
  const fallback = {
    rate_limit: spec.errors[429],
    symbol: spec.errors[600],
    authentication: spec.errors[401],
    plan_limit: spec.errors[603],
    request: 'Check the documented return code and contact support with a sanitized trace ID.',
  }
  const advice = spec.errors[String(status) as keyof typeof spec.errors] ?? fallback[reason]
  return { httpStatus, ret, reason, advice }
}
