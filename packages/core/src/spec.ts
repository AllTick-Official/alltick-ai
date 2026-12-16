import spec from '../../../spec/alltick-api.json' with { type: 'json' }
export { spec }
export type Endpoint = keyof typeof spec.endpoints
export type Interval = keyof typeof spec.intervals
export function lookup(name: Endpoint) {
  const ep = spec.endpoints[name]
  const exampleKey = Object.hasOwn(spec.examples, name) ? name : ep.input
  const data = spec.examples[exampleKey as keyof typeof spec.examples]
  return {
    name,
    ...ep,
    example: ep.input === 'path' ? data : { trace: '<unique-id>', data },
    origin: spec.origin,
    auth: spec.auth,
    routes: spec.routes,
    ...(name.includes('kline')
      ? { intervals: spec.intervals, limits: spec.limits, marketIntervalLimits: spec.marketIntervalLimits }
      : {}),
    ...(name === 'halts' ? { exchanges: spec.exchanges, limits: spec.limits } : {}),
  }
}
export function search(query: string) {
  const normalized = query.normalize('NFKC').toLowerCase()
  const terms = normalized.split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1)
  const topics = Object.entries(spec.searchTerms)
    .filter(([, words]) =>
      words.some((word) => normalized.includes(word) || terms.some((t) => t.length >= 3 && word.includes(t))),
    )
    .map(([name]) => name)
  const rows = [
    ...Object.entries(spec.endpoints),
    ...Object.entries(spec).filter(([name]) => !['endpoints', 'searchTerms', 'examples'].includes(name)),
  ]
  return rows
    .filter(([name, details]) => {
      const text = JSON.stringify([name, details]).toLowerCase()
      return topics.includes(name) || terms.some((t) => text.includes(t)) || normalized.includes(name)
    })
    .map(([name, details]) => ({ name, details }))
}
