import { spec } from './spec.js'
const aliases = new Map(
  Object.entries(spec.aliases).map(([name, code]) => [name.normalize('NFKC').toUpperCase(), code]),
)
export function resolveSymbol(input: string) {
  const upper = input.normalize('NFKC').trim().toUpperCase()
  const code =
    aliases.get(upper) ??
    aliases.get(upper.replace('/', '')) ??
    upper.replace(/^([A-Z]{3})\/([A-Z]{3,4})$/, '$1$2').replace(/^0+(\d+\.HK)$/, '$1')
  if (!/^\.?[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/.test(code) || code.length > 40)
    throw new Error('invalid_symbol')
  const suffix = code.split('.').at(-1)!
  const stock =
    code.includes('.') && spec.routing.suffixes.includes(suffix) && !spec.routing.cfd.includes(code)
  const market = stock ? 'stock' : 'other'
  const known =
    stock ||
    spec.routing.cfd.includes(code) ||
    aliases.has(upper) ||
    Object.values(spec.aliases).includes(code)
  const note =
    code === 'SPX500'
      ? spec.routing.ambiguities.SPX500
      : 'Inferred route only. Verify the code in the instrument catalog.'
  return {
    code,
    market,
    ...spec.routes[market],
    equity: stock && !spec.routing.indices.includes(code),
    ...(known ? { confidence: 'recognized' } : { confidence: 'inferred', note }),
  }
}
