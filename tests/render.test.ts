import { describe, it, expect } from 'vitest'
import { severityColor, findingsMatrixRows, phaseCursor, colorizeDiff } from '../src/tui/render'

describe('tui render helpers', () => {
  it('severityColor is defined for all levels', () => {
    for (const s of ['critical', 'high', 'medium', 'low', 'info'] as const) expect(severityColor(s)).toMatch(/^#/)
  })
  it('findingsMatrixRows groups + orders critical→info', () => {
    const rows = findingsMatrixRows([{ severity: 'low', title: 'a' }, { severity: 'critical', title: 'b' }, { severity: 'low', title: 'c' }])
    expect(rows[0]).toEqual({ severity: 'critical', count: 1 })
    expect(rows.find((r) => r.severity === 'low')).toEqual({ severity: 'low', count: 2 })
  })
  it('phaseCursor marks the active phase', () => {
    const line = phaseCursor('patch')
    expect(line).toContain('patch')
    expect(line).toMatch(/▸\s*patch|patch\s*◂|\[patch\]/)
  })
  it('colorizeDiff colors +/- lines', () => {
    const parts = colorizeDiff('@@ -1 +1 @@\n-old\n+new\n')
    expect(parts.find((p) => p.text === '+new')?.color).toBe('green')
    expect(parts.find((p) => p.text === '-old')?.color).toBe('red')
  })
})
