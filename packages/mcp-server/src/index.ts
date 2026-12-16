import { parseArgs } from 'node:util'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from './server.js'
import { init, InitError } from './init.js'
import pkg from '../package.json' with { type: 'json' }
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      version: { type: 'boolean' },
      client: { type: 'string' },
      'dry-run': { type: 'boolean' },
      yes: { type: 'boolean' },
    },
  })
  if (values.help)
    console.log(
      'alltick-mcp-server (local stdio)\nalltick-mcp-server init --client cursor|claude|codex|vscode [--dry-run | --yes]\n--help  --version',
    )
  else if (values.version) console.log(pkg.version)
  else if (positionals.length === 1 && positionals[0] === 'init')
    init(values.client ?? '', values.yes && !values['dry-run'])
  else if (process.argv.length === 2) await createServer().connect(new StdioServerTransport())
  else throw new Error()
} catch (err) {
  console.error(
    err instanceof InitError
      ? err.message
      : 'Cannot start or update configuration. Check arguments, permissions, syntax and existing entries. See --help.',
  )
  process.exitCode = 1
}
