import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
const bin = resolve('packages/mcp-server/dist/index.js')
for (const [client, path] of Object.entries({
  cursor: '.cursor/mcp.json',
  claude: '.mcp.json',
  vscode: '.vscode/mcp.json',
  codex: '.codex/config.toml',
})) {
  test(client + ' preview, atomic merge, no credentials or overwrite', (t) => {
    const cwd = mkdtempSync(join(tmpdir(), 'alltick-'))
    t.after(() => rmSync(cwd, { recursive: true, force: true }))
    const file = join(cwd, path)
    const run = (...args) =>
      spawnSync(process.execPath, [bin, 'init', '--client', client, ...args], {
        cwd,
        env: { HOME: cwd, ALLTICK_API_KEY: 'private-sentinel' },
        encoding: 'utf8',
      })
    const preview = run('--dry-run', '--yes')
    assert.equal(preview.status, 0)
    assert.match(preview.stdout, /alltick-mcp-server/)
    assert.doesNotMatch(preview.stdout, /private-sentinel/)
    assert.ok(!existsSync(file))
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, client === 'codex' ? 'model = "existing-secret"' : '{"other":"existing-secret"}')
    assert.doesNotMatch(run('--dry-run').stdout, /existing-secret/)
    assert.equal(run('--yes').status, 0)
    const written = readFileSync(file, 'utf8')
    assert.match(written, /existing-secret/)
    assert.match(written, /ALLTICK_API_KEY/)
    assert.doesNotMatch(written, /private-sentinel/)
    assert.notEqual(run('--yes').status, 0)
    assert.equal(readFileSync(file, 'utf8'), written)
    assert.equal(readdirSync(dirname(file)).length, 1)
  })
}
