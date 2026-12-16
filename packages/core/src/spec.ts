import spec from '../../../spec/alltick-api.json' with { type: 'json' }
export { spec }
export type Endpoint = keyof typeof spec.endpoints
export type Interval = keyof typeof spec.intervals
export function lookup(name: Endpoint) {
  const ep = spec.endpoints[name]
  const data = spec.examples[ep.input as keyof typeof spec.examples]
  return {
    name,
    ...ep,
    example: ep.input === 'path' ? data : { trace: '<unique-id>', data },
    origin: spec.origin,
    auth: spec.auth,
    routes: spec.routes,
    ...(name.includes('kline') ? { intervals: spec.intervals, limits: spec.limits } : {}),
    ...(name === 'halts' ? { exchanges: spec.exchanges } : {}),
  }
}
export function search(query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  return [...Object.entries(spec.endpoints), ...Object.entries(spec).filter(([name]) => name !== 'endpoints')]
    .filter((row) => terms.some((t) => JSON.stringify(row).toLowerCase().includes(t)))
    .map(([name, details]) => ({ name, details }))
}
