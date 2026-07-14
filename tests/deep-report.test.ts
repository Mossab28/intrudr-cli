import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { buildDeepManifest } from '../src/report/deep-report'

const ROOT = join(__dirname, 'fixtures/sample-repo')

describe('buildDeepManifest', () => {
  const m = buildDeepManifest(ROOT)
  it('populates the deep fields', () => {
    expect(m.routeDetails?.length).toBeGreaterThanOrEqual(2)
    expect(m.dataSinks).toEqual(expect.arrayContaining(['raw-sql', 'dangerouslySetInnerHTML']))
    expect(m.authFlow).toBeTruthy()
  })
  it('keeps the legacy required fields', () => {
    expect(Array.isArray(m.stack)).toBe(true)
    expect(Array.isArray(m.routes)).toBe(true)
    expect(typeof m.secretsCount).toBe('number')
    expect(m.secretsCount).toBeGreaterThanOrEqual(3)
  })
  it('never leaks secret values (privacy invariant)', () => {
    const blob = JSON.stringify(m)
    expect(blob).not.toContain('sk_live_xxx')
    expect(blob).not.toContain('postgres://')
    expect(blob).not.toMatch(/JWT_TOKEN=abc/)
  })
})
