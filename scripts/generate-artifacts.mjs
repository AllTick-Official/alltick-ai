import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const spec = JSON.parse(readFileSync('spec/alltick-api.json'))
const check = process.argv.includes('--check')
function emit(file, text) {
  if (check) {
    if (readFileSync(file, 'utf8') !== text) throw new Error('Stale artifact ' + file)
  } else writeFileSync(file, text)
}
const lines = (obj) =>
  Object.entries(obj)
    .map(([name, value]) => '- ' + name + ' → ' + value)
    .join('\n')
const block = (obj) => '\x60\x60\x60json\n' + JSON.stringify(obj, null, 2) + '\n\x60\x60\x60'
const endpoints = Object.entries(spec.endpoints)
  .map(([name, e]) => {
    const data = spec.examples[name] ?? spec.examples[e.input]
    return [
      '## ' + name,
      '`' + e.method + ' ' + e.path + '`',
      e.description.replace(/\.?$/, '. Read ') + (e.input === 'path' ? e.result : 'data.' + e.result) + '.',
      ...(e.pathNote ? [e.pathNote] : []),
      e.input === 'path'
        ? 'Exchanges: ' +
          spec.exchanges.join(', ') +
          '\n\nExample: ' +
          data +
          '\n\nPage 1–' +
          spec.limits.haltMaxPage +
          ', size 1–' +
          spec.limits.haltMaxSize +
          '. Allow ' +
          spec.limits.haltPaceMs / 1000 +
          ' seconds between requests.'
        : (e.input === 'query' ? 'Encode as query' : 'JSON body') +
          '\n\n' +
          block({ trace: '<unique-id>', data }),
    ].join('\n\n')
  })
  .join('\n\n')
const refs = {
  'rest-api': [
    'REST v1',
    spec.origin,
    spec.auth,
    'Replace {market} with the HTTP prefix in symbols-and-routing. Check HTTP and ret = 200 except for trading status.',
    endpoints,
    '## Intervals',
    lines(spec.intervals),
    'Stocks do not support kline_type ' + spec.stockUnsupportedIntervals.join(' or ') + '.',
    '## Market interval limits',
    'quote-stock-b-api: ' +
      spec.marketIntervalLimits['quote-stock-b-api'].allowedIntervals.join(', ') +
      ' (excludes ' +
      spec.marketIntervalLimits['quote-stock-b-api'].excludedIntervals.join(', ') +
      ').',
    'quote-b-api: ' + spec.marketIntervalLimits['quote-b-api'].allowedIntervals.join(', ') + '.',
    '## Legacy migration only',
    'Old token-query paths to replace: ' + spec.legacy.join(', '),
  ],
  'symbols-and-routing': [
    'Symbols and routing',
    spec.routing.rule,
    block(spec.routes),
    block(spec.routing),
    '## Known aliases',
    lines(spec.aliases),
  ],
  'plans-and-limits': [
    'Plans and limits',
    spec.limits.plans,
    lines(Object.fromEntries(Object.entries(spec.limits).filter(([k]) => k !== 'plans'))),
    '## HTTP, WebSocket and application errors',
    lines(spec.errors),
  ],
  websocket: [
    'WebSocket',
    ...Object.values(spec.routes).map((r) => spec.origin.replace('https:', 'wss:') + '/' + r.ws),
    spec.ws.rule,
    'Send a heartbeat every ' +
      spec.ws.heartbeatSeconds +
      ' seconds. Check acknowledgements and stop at the local event or time limit.',
    lines(spec.ws.commands),
    block({
      cmd_id: spec.ws.commands.trade,
      seq_id: 1,
      trace: '<unique-id>',
      data: { symbol_list: [{ code: 'BTCUSDT' }] },
    }),
  ],
}
const parts = []
for (const [name, [title, ...sections]] of Object.entries(refs)) {
  const text =
    '# ' + title + '\n\n<!-- Generated from spec/alltick-api.json. -->\n\n' + sections.join('\n\n') + '\n'
  if (!process.argv.includes('--dist-only'))
    emit('skills/alltick-market-data/references/' + name + '.md', text)
  parts.push(text)
}
if (!check) mkdirSync('dist', { recursive: true })
const summary =
  '# AllTick market data\n\n> Read-only REST v1 and WebSocket market data integration. Offline docs and symbol routing need no key; for live calls, get a free API key at https://alltick.co/register and set ALLTICK_API_KEY in your environment (never commit plaintext keys).\n\n## References\n\n' +
  [...Object.keys(refs), 'integration-recipes']
    .map(
      (name) =>
        '- [' +
        name +
        '](https://github.com/AllTick-Official/alltick-ai/blob/main/skills/alltick-market-data/references/' +
        name +
        '.md)',
    )
    .join('\n') +
  '\n'
emit('dist/llms.txt', summary)
emit(
  'dist/llms-full.txt',
  [
    summary,
    ...parts,
    readFileSync('skills/alltick-market-data/references/integration-recipes.md', 'utf8'),
  ].join('\n'),
)
