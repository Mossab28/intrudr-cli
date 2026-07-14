import type { Finding } from '../types'
import type { grepTool } from './tools'
import type { callAgentLLM } from '../api/client'

export interface Mapping { file: string; line: number | null; symbol?: string; rationale: string; confident: boolean }

const STOP = new Set(['api', 'the', 'in', 'of', 'and', 'a', 'to', 'is', 'on', 'for', 'with', 'http', 'https', 'www'])

export function deriveGrepTerms(finding: Finding): string[] {
  const terms = new Set<string>()
  if (finding.affectedUrl) {
    try {
      const u = new URL(finding.affectedUrl)
      for (const seg of u.pathname.split('/')) if (seg && !STOP.has(seg.toLowerCase())) terms.add(seg)
      for (const [k] of u.searchParams) terms.add(k)
    } catch { /* not a URL */ }
  }
  for (const w of finding.title.toLowerCase().split(/[^\w]+/)) if (w.length > 2 && !STOP.has(w)) terms.add(w)
  return [...terms].slice(0, 8)
}

export function buildMapPrompt(finding: Finding, evidence: { path: string; line: number; text: string }[]): { system: string; prompt: string } {
  const system = 'You are a security engineer mapping an external pentest finding to the exact source location. Reply with ONLY a JSON object: {"file":string,"line":number|null,"symbol":string|null,"rationale":string,"confident":boolean}. Base your answer strictly on the provided evidence snippets. If nothing matches, set confident=false and file to your best guess or "".'
  const ev = evidence.map((e) => `- ${e.path}:${e.line}  ${e.text}`).join('\n') || '(no local matches found)'
  const prompt = `FINDING\nseverity: ${finding.severity}\ntitle: ${finding.title}\nurl: ${finding.affectedUrl ?? 'n/a'}\nremediation hint: ${finding.remediation ?? 'n/a'}\n\nLOCAL EVIDENCE (grep hits, snippets only)\n${ev}\n\nReturn the JSON mapping now.`
  return { system, prompt }
}

export function parseMapping(text: string): Mapping {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = (fenced ? fenced[1] : text).trim()
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}')
  const json = start >= 0 && end > start ? raw.slice(start, end + 1) : raw
  const o = JSON.parse(json) as Record<string, unknown>
  return { file: String(o.file ?? ''), line: typeof o.line === 'number' ? o.line : null, symbol: o.symbol ? String(o.symbol) : undefined, rationale: String(o.rationale ?? ''), confident: o.confident === true }
}

export async function mapFinding(deps: {
  workdir: string; config: { apiUrl: string; apiKey: string }; finding: Finding
  grep: typeof grepTool; call: typeof callAgentLLM; log?: (m: string) => void
}): Promise<Mapping> {
  const terms = deriveGrepTerms(deps.finding)
  const evidence: { path: string; line: number; text: string }[] = []
  for (const t of terms) { for (const h of deps.grep(deps.workdir, t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), { maxHits: 5 })) evidence.push(h) }
  const seen = new Set<string>()
  const uniq = evidence.filter((e) => { const k = `${e.path}:${e.line}`; if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 20)
  const { system, prompt } = buildMapPrompt(deps.finding, uniq)
  deps.log?.(`Mapping "${deps.finding.title}" (${uniq.length} evidence lines)…`)
  const res = await deps.call({ apiUrl: deps.config.apiUrl, apiKey: deps.config.apiKey, prompt, system, operation: 'agent.map' }, undefined)
  return parseMapping(res.text)
}
