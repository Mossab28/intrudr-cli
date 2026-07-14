import { createInterface } from 'node:readline/promises'
import { saveConfig, configPath } from '../config'

export async function login(opts: { apiUrl?: string }): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const apiKey = (await rl.question('IntrudR API key (from /settings/api-keys): ')).trim()
  rl.close()
  if (!apiKey) { console.error('No key entered. Aborting.'); process.exitCode = 1; return }
  const apiUrl = opts.apiUrl?.trim() || 'https://intrudr.io'
  saveConfig({ apiKey, apiUrl })
  console.log(`Saved to ${configPath()}. You're ready — try: intrudr scan https://your-app.com`)
}
