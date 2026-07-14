import { describe, it, expect } from 'vitest'
import { submitScan, pollScan, callAgentLLM, IntrudrApiError } from '../src/api/client'

const fetchOnce = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  (async () => ({ status, json: async () => body, headers: { get: (k: string) => headers[k.toLowerCase()] ?? null } })) as unknown as typeof fetch

describe('api client', () => {
  it('submitScan sends deep manifest + acknowledged, returns id', async () => {
    let sent: any
    const f = (async (_u: string, init: any) => { sent = JSON.parse(init.body); return { status: 201, json: async () => ({ id: 'scan1', reportUrl: 'https://intrudr.io/scans/scan1' }), headers: { get: () => null } } }) as unknown as typeof fetch
    const r = await submitScan({ apiUrl: 'https://x', apiKey: 'k', target: 'https://t', depth: 'light', manifest: { stack: [], routes: [], deps: [], secretsCount: 0, routeDetails: [{ path: '/a' }] } }, f)
    expect(r.id).toBe('scan1')
    expect(sent.acknowledged).toBe(true)
    expect(sent.manifest.routeDetails[0].path).toBe('/a')
  })
  it('submitScan throws IntrudrApiError on 402', async () => {
    await expect(submitScan({ apiUrl: 'https://x', apiKey: 'k', target: 't', depth: 'light', manifest: { stack: [], routes: [], deps: [], secretsCount: 0 } }, fetchOnce(402, { error: 'Upgrade', upgrade: 'https://intrudr.io/pricing' }))).rejects.toBeInstanceOf(IntrudrApiError)
  })
  it('pollScan resolves DONE with mapped findings', async () => {
    const f = fetchOnce(200, { status: 'DONE', reportUrl: 'r', riskScore: 42, vulnerabilities: [{ severity: 'High', title: 'XSS', affectedUrl: 'https://t/s', remediation: 'encode' }], recon: { rationale: 'guided' } })
    const r = await pollScan({ apiUrl: 'https://x', apiKey: 'k', id: 'scan1' }, { fetchImpl: f, sleep: async () => {} })
    expect(r.status).toBe('DONE'); expect(r.failed).toBe(false)
    expect(r.findings).toEqual([{ severity: 'high', title: 'XSS', affectedUrl: 'https://t/s', description: undefined, remediation: 'encode' }])
    expect(r.reconNote).toBe('guided')
  })
  it('pollScan honours Retry-After on 429 then continues', async () => {
    const seq = [ { status: 429, json: async () => ({}), headers: { get: (k: string) => (k.toLowerCase() === 'retry-after' ? '1' : null) } }, { status: 200, json: async () => ({ status: 'DONE', vulnerabilities: [] }), headers: { get: () => null } } ]
    let i = 0
    const f = (async () => seq[i++]) as unknown as typeof fetch
    let slept = 0
    const r = await pollScan({ apiUrl: 'x', apiKey: 'k', id: 's' }, { fetchImpl: f, sleep: async (ms: number) => { slept += ms } })
    expect(r.status).toBe('DONE'); expect(slept).toBe(1000)
  })
  it('callAgentLLM returns text + token accounting', async () => {
    const f = fetchOnce(200, { text: 'hello', provider: 'anthropic', tokensCharged: 120, tokensRemaining: 999 })
    const r = await callAgentLLM({ apiUrl: 'x', apiKey: 'k', prompt: 'hi', operation: 'agent.map' }, f)
    expect(r.text).toBe('hello'); expect(r.tokensCharged).toBe(120)
  })
  it('callAgentLLM maps 402 exhaustion to IntrudrApiError', async () => {
    await expect(callAgentLLM({ apiUrl: 'x', apiKey: 'k', prompt: 'hi', operation: 'agent.map' }, fetchOnce(402, { error: 'exhausted' }))).rejects.toBeInstanceOf(IntrudrApiError)
  })
})
