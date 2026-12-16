import { build } from 'esbuild'
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const pkg = JSON.parse(readFileSync('packages/mcp-server/package.json'))
const name = 'alltick-market-data'
const cli = 'skills/' + name + '/scripts/alltick.mjs'
async function bundle(entry, outfile, bin = false) {
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22.4',
    external: Object.keys(pkg.dependencies),
    banner: bin ? { js: '#!/usr/bin/env node' } : {},
  })
  if (bin) chmodSync(outfile, 0o755)
}
for (const p of ['core', 'mcp-server']) rmSync('packages/' + p + '/dist', { recursive: true, force: true })
await bundle('packages/core/src/index.ts', 'packages/core/dist/index.js')
await bundle('packages/core/src/cli.ts', cli, true)
await bundle('packages/mcp-server/src/index.ts', 'packages/mcp-server/dist/index.js', true)
mkdirSync('dist', { recursive: true })
execFileSync(process.execPath, ['scripts/generate-artifacts.mjs', '--dist-only'])
const zip = name + '.zip'
rmSync('dist/' + zip, { force: true })
execFileSync(
  'zip',
  [
    '-q',
    '-X',
    '../dist/' + zip,
    ...[
      'SKILL.md',
      'CHANGELOG.md',
      'scripts/alltick.mjs',
      ...['rest-api', 'symbols-and-routing', 'plans-and-limits', 'websocket', 'integration-recipes'].map(
        (n) => 'references/' + n + '.md',
      ),
    ].map((file) => name + '/' + file),
  ],
  { cwd: 'skills' },
)
const sha256 = createHash('sha256')
  .update(readFileSync('dist/' + zip))
  .digest('hex')
const url = 'https://github.com/AllTick-Official/alltick-ai/releases/download/v' + pkg.version + '/' + zip
writeFileSync(
  'dist/skills.json',
  JSON.stringify({ skills: [{ name, version: pkg.version, sha256, url }] }, null, 2) + '\n',
)
