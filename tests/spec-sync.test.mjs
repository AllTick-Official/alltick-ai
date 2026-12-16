import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('references and LLM documents match the contract', () =>
  execFileSync(process.execPath, ['scripts/generate-artifacts.mjs', '--check']))
test('release metadata, package and registry agree', () => {
  const json = (path) => JSON.parse(readFileSync(path))
  const skill = json('dist/skills.json').skills[0],
    pkg = json('packages/mcp-server/package.json'),
    manifest = json('packages/mcp-server/server.json')
  assert.equal(pkg.version, manifest.version)
  assert.equal(pkg.mcpName, manifest.name)
  assert.equal(pkg.name, manifest.packages[0].identifier)
  assert.equal(pkg.version, manifest.packages[0].version)
  assert.equal(pkg.version, skill.version)
  assert.equal(
    skill.sha256,
    createHash('sha256')
      .update(readFileSync('dist/' + skill.name + '.zip'))
      .digest('hex'),
  )
})
