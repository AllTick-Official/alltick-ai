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
      [
        'alltick-mcp-server (local read-only stdio MCP server)',
        '',
        'Usage:',
        '  alltick-mcp-server                                                    Start stdio server',
        '  alltick-mcp-server init --client cursor|claude|codex|vscode --dry-run Preview config diff',
        '  alltick-mcp-server init --client cursor|claude|codex|vscode --yes     Write client config',
        '  alltick-mcp-server --help | --version',
        '',
        'Auth:',
        '  5 offline tools work immediately with no API key.',
        '  5 live market data tools read ALLTICK_API_KEY from your environment (fallback: ALLTICK_API_TOKEN).',
        '  Get a free API key at https://alltick.co/register',
      ].join('\n'),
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
