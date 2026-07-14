import { describe, it, expect, vi } from 'vitest'
import { buildMapPrompt, deriveGrepTerms, parseMapping, mapFinding } from '../src/agent/map'
import type { Finding } from '../src/types'

const finding: Finding = { severity: 'high', title: 'Reflected XSS in q parameter', affectedUrl: 'https://t/api/search?q=<script>', remediation: 'encode output' }

describe('map step', () => {
  it('derives grep terms from the finding', () => {
    const terms = deriveGrepTerms(finding)
    expect(terms).toEqual(expect.arrayContaining(['search', 'q']))
  })
  it('buildMapPrompt embeds evidence but not whole files', () => {
    const { prompt } = buildMapPrompt(finding, [{ path: 'src/app/api/search/route.ts', line: 2, text: "const q = searchParams.get('q')" }])
    expect(prompt).toContain('src/app/api/search/route.ts')
    expect(prompt).toContain('Reflected XSS')
  })
  it('parseMapping tolerates code-fenced JSON', () => {
    const m = parseMapping('```json\n{"file":"src/app/api/search/route.ts","line":2,"rationale":"reflects q","confident":true}\n```')
    expect(m).toMatchObject({ file: 'src/app/api/search/route.ts', line: 2, confident: true })
  })
  it('mapFinding wires grep → gateway → mapping', async () => {
    const grep = vi.fn(() => [{ path: 'src/app/api/search/route.ts', line: 2, text: "searchParams.get('q')" }])
    const call = vi.fn(async () => ({ text: '{"file":"src/app/api/search/route.ts","line":2,"rationale":"x","confident":true}', tokensCharged: 50, tokensRemaining: 10 }))
    const m = await mapFinding({ workdir: '/x', config: { apiUrl: 'u', apiKey: 'k' }, finding, grep: grep as any, call: call as any })
    expect(call).toHaveBeenCalledWith(expect.objectContaining({ operation: 'agent.map' }), undefined)
    expect(m.file).toBe('src/app/api/search/route.ts')
  })
})
