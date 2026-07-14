import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, relative, join, isAbsolute } from 'node:path'

export class ToolError extends Error { constructor(m: string) { super(m); this.name = 'ToolError' } }

const SKIP = new Set(['node_modules', '.git', 'dist', '.next', 'coverage'])

export function safeResolve(workdir: string, rel: string): string {
  if (isAbsolute(rel)) throw new ToolError(`Absolute paths not allowed: ${rel}`)
  const abs = resolve(workdir, rel)
  const rp = relative(workdir, abs)
  if (rp.startsWith('..') || isAbsolute(rp)) throw new ToolError(`Path escapes repo: ${rel}`)
  return abs
}

export function readFileTool(workdir: string, rel: string, maxBytes = 200_000): { path: string; content: string } {
  const abs = safeResolve(workdir, rel)
  const content = readFileSync(abs, 'utf8').slice(0, maxBytes)
  return { path: rel, content }
}

export function applyEdit(workdir: string, rel: string, newContent: string): void {
  const abs = safeResolve(workdir, rel)
  writeFileSync(abs, newContent)
}

export function grepTool(workdir: string, pattern: string, opts: { glob?: RegExp; maxHits?: number } = {}): { path: string; line: number; text: string }[] {
  const re = new RegExp(pattern)
  const maxHits = opts.maxHits ?? 100
  const hits: { path: string; line: number; text: string }[] = []
  const walk = (dir: string) => {
    if (hits.length >= maxHits) return
    let entries: string[]
    try { entries = readdirSync(dir) } catch { return }
    for (const e of entries) {
      if (SKIP.has(e)) continue
      const full = join(dir, e)
      let st
      try { st = statSync(full) } catch { continue }
      if (st.isDirectory()) { walk(full); continue }
      const rel = relative(workdir, full)
      if (opts.glob && !opts.glob.test(rel)) continue
      if (!/\.(t|j)sx?$|\.py$|\.go$|\.rb$|\.env/.test(rel)) continue
      let content: string
      try { content = readFileSync(full, 'utf8') } catch { continue }
      const lines = content.split('\n')
      for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) { hits.push({ path: rel, line: i + 1, text: lines[i].trim().slice(0, 200) }); if (hits.length >= maxHits) return }
      }
    }
  }
  walk(workdir)
  return hits
}
