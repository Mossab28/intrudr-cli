import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const AUTH_SYMBOLS = ['getServerSession', 'getApiCaller', 'getApiCallerFromRequest', 'requireUser', 'auth(', 'withAuth', 'verifyJwt', 'nextauth']
function read(workdir: string, rel: string): string { try { return readFileSync(join(workdir, rel), 'utf8') } catch { return '' } }

export function detectStack(files: string[], pkg: Record<string, string>): string[] {
  const s = new Set<string>()
  const known = ['next', 'react', 'prisma', 'express', 'fastify', 'nestjs', 'vue', 'svelte', 'drizzle', 'mongoose']
  for (const k of known) if (pkg[k] || pkg[`@${k}/core`]) s.add(k)
  if (files.some((f) => f.includes('app/') && f.endsWith('route.ts'))) s.add('next')
  if (files.some((f) => f.endsWith('.py'))) s.add('python')
  if (files.some((f) => f === 'go.mod')) s.add('go')
  return [...s]
}

// Next.js App Router: src/app/api/**/route.ts  →  /api/**
function routePathFromFile(rel: string): string | null {
  const norm = rel.replace(/\\/g, '/')
  const m = norm.match(/app\/(.*)\/route\.(t|j)sx?$/)
  if (!m) return null
  return '/' + m[1]
}
const METHOD_RE = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g
const PARAM_RES = [/searchParams\.get\(\s*['"]([\w-]+)['"]/g, /req\.query\.([\w$]+)/g, /body\.([\w$]+)/g]

export function collectRoutes(workdir: string, files: string[]): { path: string; methods?: string[]; params?: string[]; auth?: boolean }[] {
  const out: { path: string; methods?: string[]; params?: string[]; auth?: boolean }[] = []
  for (const rel of files) {
    const path = routePathFromFile(rel)
    if (!path) continue
    const src = read(workdir, rel)
    const methods = [...src.matchAll(METHOD_RE)].map((m) => m[1])
    const params = new Set<string>()
    for (const re of PARAM_RES) for (const m of src.matchAll(re)) params.add(m[1])
    for (const seg of path.matchAll(/\[([\w-]+)\]/g)) params.add(seg[1])
    const auth = AUTH_SYMBOLS.some((sym) => src.includes(sym))
    out.push({ path, ...(methods.length ? { methods: [...new Set(methods)] } : {}), ...(params.size ? { params: [...params] } : {}), ...(auth ? { auth: true } : {}) })
  }
  return out
}

export function collectAuthFlow(workdir: string, files: string[]): string | undefined {
  const candidates = files.filter((f) => /auth|session|login|jwt/i.test(f) && /\.(t|j)sx?$/.test(f))
  for (const rel of candidates) {
    const src = read(workdir, rel).toLowerCase()
    if (src.includes('jwt')) return 'JWT-based sessions'
    if (src.includes('nextauth') || src.includes('getserversession')) return 'NextAuth session auth'
    if (src.includes('bearer') || src.includes('api key') || src.includes('apikey')) return 'Bearer API-key auth'
    if (src.includes('cookie') && src.includes('session')) return 'Cookie session auth'
  }
  return undefined
}

const SINK_PATTERNS: { name: string; test: (s: string) => boolean }[] = [
  { name: 'raw-sql', test: (s) => /\$queryRaw|\.query\(|knex\.raw|sequelize\.query/.test(s) },
  { name: 'dangerouslySetInnerHTML', test: (s) => s.includes('dangerouslySetInnerHTML') },
  { name: 'child_process', test: (s) => /child_process|\bexec\(|\bexecSync\(|\bspawn\(/.test(s) },
  { name: 'eval', test: (s) => /\beval\(|new Function\(/.test(s) },
  { name: 'fs-path', test: (s) => /readFile\(|createReadStream\(|sendFile\(/.test(s) },
]

export function collectDataSinks(workdir: string, files: string[]): string[] {
  const found = new Set<string>()
  for (const rel of files) {
    if (!/\.(t|j)sx?$/.test(rel)) continue
    const src = read(workdir, rel)
    for (const p of SINK_PATTERNS) if (p.test(src)) found.add(p.name)
  }
  return [...found]
}

const SECRET_RE = /(SECRET|TOKEN|API[_-]?KEY|PASSWORD|PRIVATE[_-]?KEY|DATABASE_URL|sk_live|-----BEGIN)/i
export function countSecrets(workdir: string, files: string[]): number {
  let n = 0
  const targets = files.filter((f) => /(^|\/)\.env|\.(t|j)sx?$|\.ya?ml$/.test(f))
  for (const rel of targets) {
    for (const line of read(workdir, rel).split('\n')) if (SECRET_RE.test(line) && /[=:]/.test(line)) n++
  }
  return n
}
