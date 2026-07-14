import { Command } from 'commander'

export function buildProgram(): Command {
  const program = new Command()
  program.name('intrudr').description('Autonomous security agent for your repo and its deployed app.').version('0.1.0')

  program.command('login').description('Store your IntrudR API key (Hunter+).')
    .option('--api-url <url>', 'API base URL')
    .action(async (opts) => { (await import('./commands/login')).login(opts) })

  program.command('scan').description('Deep grey-box scan of a deployed target.')
    .argument('[url]', 'target URL')
    .option('--depth <depth>', 'light|full', 'light')
    .action(async (url, opts) => { (await import('./commands/scan')).scan(url, opts) })

  program.command('secure').description('Full agentic loop: scan → map → patch → re-verify.')
    .argument('[url]', 'target URL')
    .option('--depth <depth>', 'light|full', 'light')
    .option('--budget <tokens>', 'per-session token cap', '2000000')
    .action(async (url, opts) => { (await import('./commands/secure')).secure(url, opts) })

  program.command('status').description('Render the current war room for a scan.')
    .argument('<scanId>', 'scan id')
    .action(async (scanId) => { (await import('./commands/status')).status(scanId) })

  return program
}

async function main(): Promise<void> {
  await buildProgram().parseAsync(process.argv)
}

if (process.env.NODE_ENV !== 'test') void main()
