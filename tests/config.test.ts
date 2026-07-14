import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let home: string
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'intrudr-')); process.env.HOME = home; process.env.USERPROFILE = home })
afterEach(() => { rmSync(home, { recursive: true, force: true }); delete process.env.INTRUDR_API_KEY; delete process.env.INTRUDR_API_URL })

describe('config', () => {
  it('round-trips saveConfig → loadConfig', async () => {
    const { saveConfig, loadConfig, configPath } = await import('../src/config')
    saveConfig({ apiKey: 'sk-test', apiUrl: 'https://intrudr.io' })
    expect(existsSync(configPath())).toBe(true)
    expect(loadConfig()).toEqual({ apiKey: 'sk-test', apiUrl: 'https://intrudr.io' })
  })
  it('returns null when unconfigured', async () => {
    const { loadConfig } = await import('../src/config')
    expect(loadConfig()).toBeNull()
  })
  it('resolveConfig prefers env overrides', async () => {
    process.env.INTRUDR_API_KEY = 'sk-env'
    process.env.INTRUDR_API_URL = 'https://staging.intrudr.io'
    const { resolveConfig } = await import('../src/config')
    expect(resolveConfig()).toEqual({ apiKey: 'sk-env', apiUrl: 'https://staging.intrudr.io' })
  })
  it('resolveConfig throws a friendly error when nothing is set', async () => {
    const { resolveConfig } = await import('../src/config')
    expect(() => resolveConfig()).toThrow(/intrudr login/)
  })
})
