import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'

export interface IntrudrConfig { apiKey: string; apiUrl: string }

const DEFAULT_URL = 'https://intrudr.io'

export function configDir(): string { return join(homedir(), '.intrudr') }
export function configPath(): string { return join(configDir(), 'config.json') }

export function saveConfig(c: IntrudrConfig): void {
  mkdirSync(configDir(), { recursive: true, mode: 0o700 })
  writeFileSync(configPath(), JSON.stringify(c, null, 2), { mode: 0o600 })
}

export function loadConfig(): IntrudrConfig | null {
  if (!existsSync(configPath())) return null
  try {
    const raw = JSON.parse(readFileSync(configPath(), 'utf8')) as Partial<IntrudrConfig>
    if (typeof raw.apiKey !== 'string') return null
    return { apiKey: raw.apiKey, apiUrl: raw.apiUrl || DEFAULT_URL }
  } catch { return null }
}

export function resolveConfig(): IntrudrConfig {
  const envKey = process.env.INTRUDR_API_KEY
  if (envKey) return { apiKey: envKey, apiUrl: process.env.INTRUDR_API_URL || DEFAULT_URL }
  const c = loadConfig()
  if (!c) throw new Error('Not logged in. Run `intrudr login` to store your IntrudR API key (Hunter+).')
  if (process.env.INTRUDR_API_URL) return { ...c, apiUrl: process.env.INTRUDR_API_URL }
  return c
}
