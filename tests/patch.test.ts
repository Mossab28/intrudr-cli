import { describe, it, expect, vi } from 'vitest'
import { buildPatchPrompt, parsePatchReply, computeDiff, generatePatch } from '../src/agent/patch'
import type { Finding } from '../src/types'
import type { Mapping } from '../src/agent/map'

const finding: Finding = { severity: 'high', title: 'Reflected XSS', remediation: 'encode' }
const mapping: Mapping = { file: 'src/app/api/search/route.ts', line: 2, rationale: 'reflects q', confident: true }

describe('patch step', () => {
  it('computeDiff produces a unified diff', () => {
    const d = computeDiff('a.ts', 'const x = 1\n', 'const x = 2\n')
    expect(d).toContain('-const x = 1')
    expect(d).toContain('+const x = 2')
  })
  it('parsePatchReply reads fenced JSON', () => {
    const r = parsePatchReply('```json\n{"newContent":"const x = 2\\n","explanation":"fix"}\n```')
    expect(r.newContent).toBe('const x = 2\n'); expect(r.explanation).toBe('fix')
  })
  it('buildPatchPrompt includes the target file and finding', () => {
    const { prompt } = buildPatchPrompt(finding, mapping, { path: 'src/app/api/search/route.ts', content: 'CODE' })
    expect(prompt).toContain('CODE'); expect(prompt).toContain('Reflected XSS')
  })
  it('generatePatch reads file, calls gateway, computes diff', async () => {
    const read = vi.fn(() => ({ path: mapping.file, content: 'const x = 1\n' }))
    const call = vi.fn(async () => ({ text: '{"newContent":"const x = 2\\n","explanation":"encode output"}', tokensCharged: 80, tokensRemaining: 5 }))
    const p = await generatePatch({ workdir: '/x', config: { apiUrl: 'u', apiKey: 'k' }, finding, mapping, read: read as any, call: call as any })
    expect(call).toHaveBeenCalledWith(expect.objectContaining({ operation: 'agent.patch' }), undefined)
    expect(p.newContent).toBe('const x = 2\n')
    expect(p.diff).toContain('+const x = 2')
  })
})
