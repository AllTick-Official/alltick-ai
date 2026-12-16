import { tmpdir } from 'node:os'
import { resolve, dirname, join } from 'node:path'
import { build } from 'esbuild'
import {
  chmodSync,
  copyFileSync,
  mkdtempSync,
  utimesSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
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
const files = [
  'SKILL.md',
  'CHANGELOG.md',
  'scripts/alltick.mjs',
  ...['rest-api', 'symbols-and-routing', 'plans-and-limits', 'websocket', 'integration-recipes'].map(
    (n) => 'references/' + n + '.md',
  ),
]
  .map((file) => name + '/' + file)
  .sort()
// 在临时目录统一权限和时间，保留工作区源文件的时间戳。
const stage = mkdtempSync(join(tmpdir(), 'alltick-release-'))
const fixed = new Date('2026-01-01T00:00:00Z')
try {
  for (const file of files) {
    const target = join(stage, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join('skills', file), target)
    chmodSync(target, file.endsWith('.mjs') ? 0o755 : 0o644)
    utimesSync(target, fixed, fixed)
  }
  execFileSync('zip', ['-qX', resolve('dist', zip), ...files], {
    cwd: stage,
    env: { PATH: process.env.PATH, TZ: 'UTC', LC_ALL: 'C' },
  })
} finally {
  rmSync(stage, { recursive: true, force: true })
}
const sha256 = createHash('sha256')
  .update(readFileSync('dist/' + zip))
  .digest('hex')
const url = 'https://github.com/AllTick-Official/alltick-ai/releases/download/v' + pkg.version + '/' + zip
writeFileSync(
  'dist/skills.json',
  JSON.stringify({ skills: [{ name, version: pkg.version, sha256, url }] }, null, 2) + '\n',
)
