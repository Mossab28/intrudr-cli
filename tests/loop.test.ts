import { describe, it, expect, vi } from 'vitest'
import { secureLoop, BudgetExceeded } from '../src/agent/loop'
import type { Finding } from '../src/types'
import type { Patch } from '../src/agent/patch'

const manifest = { stack: ['next'], routes: [], deps: [], secretsCount: 0 }
const finding: Finding = { severity: 'high', title: 'XSS', affectedUrl: 'https://t/api/search?q=1' }
const patch: Patch = { path: 'src/a.ts', oldContent: 'a', newContent: 'b', diff: 'd', explanation: 'e' }

function baseDeps(over: Partial<Parameters<typeof secureLoop>[0]> = {}) {
  return {
    workdir: '/x', target: 'https://t', depth: 'light' as const, config: { apiUrl: 'u', apiKey: 'k' }, budgetTokens: 1_000_000,
    buildManifest: () => manifest,
    submit: vi.fn(async () => ({ id: 's1', reportUrl: 'r' })) as any,
    poll: vi.fn()
      .mockResolvedValueOnce({ status: 'DONE', reportUrl: 'r', riskScore: 50, findings: [finding], failed: false })
      .mockResolvedValueOnce({ status: 'DONE', reportUrl: 'r', riskScore: 0, findings: [], failed: false }) as any,
    map: vi.fn(async () => ({ file: 'src/a.ts', line: 1, rationale: 'r', confident: true })) as any,
    patch: vi.fn(async () => patch) as any,
    apply: vi.fn() as any,
    approve: vi.fn(async () => true),
    ...over,
  }
}

describe('secureLoop', () => {
  it('patches an approved finding and re-scans to confirm clean', async () => {
    const d = baseDeps()
    const r = await secureLoop(d)
    expect(d.apply).toHaveBeenCalledWith('/x', 'src/a.ts', 'b')
    expect(r.patched).toBe(1); expect(r.secured).toBe(true)
  })
  it('does NOT apply when the developer rejects the checkpoint', async () => {
    const approve = vi.fn(async () => false)
    const d = baseDeps({ approve })
    const r = await secureLoop(d)
    expect(d.apply).not.toHaveBeenCalled(); expect(r.patched).toBe(0)
  })
  it('skips findings the mapper is not confident about', async () => {
    const map = vi.fn(async () => ({ file: '', line: null, rationale: 'unsure', confident: false }))
    const d = baseDeps({ map: map as any })
    const r = await secureLoop(d)
    expect(d.patch).not.toHaveBeenCalled(); expect(r.patched).toBe(0)
  })
  it('aborts with BudgetExceeded when the cap is set below one map+patch', async () => {
    const d = baseDeps({ budgetTokens: 1, map: (vi.fn(async () => { throw new BudgetExceeded('cap') })) as any })
    await expect(secureLoop(d)).rejects.toBeInstanceOf(BudgetExceeded)
  })
})
