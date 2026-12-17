import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { parse, modify, applyEdits, type ParseError } from 'jsonc-parser/lib/esm/main.js'
import { parse as toml } from 'smol-toml'
const paths = {
  cursor: '.cursor/mcp.json',
  claude: '.mcp.json',
  vscode: '.vscode/mcp.json',
  codex: join(homedir(), '.codex/config.toml'),
}
export class InitError extends Error {}
function nextSteps(client: string, written: boolean) {
  const steps = [
    ...(written ? [] : ['Write this config: npx -y alltick-mcp-server init --client ' + client + ' --yes']),
    'Restart your client — the 5 offline tools work immediately with no key (try resolve_symbol("Tencent")).',
    'For live market data: register free at https://alltick.co/register, copy your API Token from https://alltick.co/dashboard, and set ALLTICK_API_KEY safely (macOS/Linux: export ALLTICK_API_KEY="your-key" in ~/.zshrc or ~/.bashrc; Windows PowerShell: [Environment]::SetEnvironmentVariable("ALLTICK_API_KEY", "your-key", "User"); on macOS, launch GUI editors from a terminal or use your host secret manager — never commit plaintext keys).',
    'Restart your client and run verify_connection with live: true to confirm connectivity.',
  ]
  return '\nNext steps:\n' + steps.map((step, i) => `  ${i + 1}. ${step}`).join('\n')
}
export function init(client: string, yes = false) {
  if (!Object.hasOwn(paths, client))
    throw new InitError('Choose --client ' + Object.keys(paths).join(', ') + '.')
  const path = paths[client as keyof typeof paths]
  if (lstatSync(dirname(path), { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error()
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (stat && !stat.isFile()) throw new Error()
  const old = stat ? readFileSync(path, 'utf8') : ''
  const duplicate = new InitError('An alltick entry already exists in ' + path + '.')
  let next: string, addition: string
  if (client === 'codex') {
    addition =
      '[mcp_servers.alltick]\ncommand = "npx"\nargs = ["-y", "alltick-mcp-server"]\nenv_vars = ["ALLTICK_API_KEY", "ALLTICK_API_TOKEN"]\n'
    next = old + '\n' + addition
    try {
      const servers = toml(old).mcp_servers
      if (servers && typeof servers === 'object' && Object.hasOwn(servers, 'alltick')) throw duplicate
      toml(next)
    } catch (err) {
      if (err === duplicate) throw duplicate
      throw new InitError('Invalid TOML syntax or table in ' + path + '.')
    }
  } else {
    const root = client === 'vscode' ? 'servers' : 'mcpServers'
    const entry = {
      ...(client === 'cursor' ? {} : { type: 'stdio' }),
      command: 'npx',
      args: ['-y', 'alltick-mcp-server'],
      env: { ALLTICK_API_KEY: client === 'claude' ? '${ALLTICK_API_KEY:-}' : '${env:ALLTICK_API_KEY}' },
    }
    const errors: ParseError[] = []
    const json = old.trim() ? old : '{}'
    const config = parse(json, errors, { allowTrailingComma: true })
    const object = (o: unknown) => !!o && typeof o === 'object' && !Array.isArray(o)
    if (errors.length || !object(config) || (root in config && !object(config[root])))
      throw new InitError('Invalid JSON syntax or structure in ' + path + '.')
    if (root in config && 'alltick' in config[root]) throw duplicate
    next = applyEdits(
      json,
      modify(json, [root, 'alltick'], entry, { formattingOptions: { insertSpaces: true, tabSize: 2 } }),
    )
    addition = JSON.stringify({ [root]: { alltick: entry } }, null, 2)
  }
  if (!yes) {
    console.log(
      '+++ ' +
        path +
        '\n' +
        addition
          .trim()
          .split('\n')
          .map((line) => '+ ' + line)
          .join('\n') +
        '\n' +
        nextSteps(client, false),
    )
    return
  }
  mkdirSync(dirname(path), { recursive: true })
  const temp = path + '.' + randomUUID()
  try {
    writeFileSync(temp, next, { mode: 0o600, flag: 'wx' })
    if (stat ? readFileSync(path, 'utf8') !== old : lstatSync(path, { throwIfNoEntry: false }))
      throw new Error()
    renameSync(temp, path)
  } finally {
    rmSync(temp, { force: true })
  }
  console.log('Added alltick to ' + path + '\n' + nextSteps(client, true))
}
