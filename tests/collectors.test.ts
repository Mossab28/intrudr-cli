import { describe, it, expect } from 'vitest'
import { join, relative } from 'node:path'
import { readdirSync, statSync } from 'node:fs'
import { detectStack, collectRoutes, collectAuthFlow, collectDataSinks, countSecrets } from '../src/report/collectors'

const ROOT = join(__dirname, 'fixtures/sample-repo')
function listFiles(dir: string, base = dir): string[] {
  const out: string[] = []
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e === '.git') continue
    const full = join(dir, e)
    if (statSync(full).isDirectory()) out.push(...listFiles(full, base))
    else out.push(relative(base, full))
  }
  return out
}
const files = listFiles(ROOT)
const pkg = { next: '15.0.0', prisma: '5.0.0', react: '18.0.0' }

describe('collectors', () => {
  it('detects the stack from deps + files', () => {
    expect(detectStack(files, pkg)).toEqual(expect.arrayContaining(['next', 'prisma', 'react']))
  })
  it('collects routes with methods, params, and auth flag', () => {
    const routes = collectRoutes(ROOT, files)
    const search = routes.find((r) => r.path === '/api/search')!
    expect(search.methods).toContain('GET')
    expect(search.params).toEqual(expect.arrayContaining(['q', 'sort']))
    const users = routes.find((r) => r.path === '/api/users/[id]')!
    expect(users.methods).toContain('POST')
    expect(users.auth).toBe(true)
  })
  it('describes the auth flow in one line without secrets', () => {
    const flow = collectAuthFlow(ROOT, files)
    expect(flow).toMatch(/jwt|nextauth|session/i)
  })
  it('collects data sinks by pattern name only', () => {
    const sinks = collectDataSinks(ROOT, files)
    expect(sinks).toEqual(expect.arrayContaining(['raw-sql', 'dangerouslySetInnerHTML']))
  })
  it('counts secrets without leaking values', () => {
    const n = countSecrets(ROOT, files)
    expect(n).toBeGreaterThanOrEqual(3)
  })
})
