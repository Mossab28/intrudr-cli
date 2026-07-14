import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileTool, grepTool, applyEdit, safeResolve, ToolError } from '../src/agent/tools'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'itools-'))
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.ts'), 'const q = req.query.q\nconsole.log(q)\n')
  writeFileSync(join(dir, 'src', 'b.ts'), 'const x = 1\n')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('agent tools', () => {
  it('readFileTool returns content', () => {
    expect(readFileTool(dir, 'src/a.ts').content).toContain('req.query.q')
  })
  it('grepTool finds matches with line numbers', () => {
    const hits = grepTool(dir, 'req\\.query')
    expect(hits[0]).toMatchObject({ path: 'src/a.ts', line: 1 })
  })
  it('applyEdit writes new content', () => {
    applyEdit(dir, 'src/b.ts', 'const x = 2\n')
    expect(readFileSync(join(dir, 'src/b.ts'), 'utf8')).toBe('const x = 2\n')
  })
  it('safeResolve rejects traversal outside the repo', () => {
    expect(() => safeResolve(dir, '../../etc/passwd')).toThrow(ToolError)
  })
  it('readFileTool rejects traversal', () => {
    expect(() => readFileTool(dir, '../../etc/passwd')).toThrow(ToolError)
  })
})
