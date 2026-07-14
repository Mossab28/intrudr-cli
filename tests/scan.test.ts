import { describe, it, expect, vi } from 'vitest'
import { runScan } from '../src/commands/scan'
import type { ReconManifest } from '../src/types'

describe('runScan', () => {
  it('builds a manifest, submits, polls, returns findings', async () => {
    const manifest: ReconManifest = { stack: ['next'], routes: ['/api/search'], deps: [], secretsCount: 1, routeDetails: [{ path: '/api/search' }] }
    const submit = vi.fn(async () => ({ id: 'scan1', reportUrl: 'https://intrudr.io/scans/scan1' }))
    const poll = vi.fn(async () => ({ status: 'DONE', reportUrl: 'https://intrudr.io/scans/scan1', riskScore: 30, findings: [{ severity: 'high' as const, title: 'XSS' }], failed: false }))
    const r = await runScan({ workdir: '/x', target: 'https://t', depth: 'light', config: { apiUrl: 'https://intrudr.io', apiKey: 'k' }, buildManifest: () => manifest, submit: submit as any, poll: poll as any })
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ target: 'https://t', depth: 'light', manifest }))
    expect(r.findings[0].title).toBe('XSS')
  })
})
