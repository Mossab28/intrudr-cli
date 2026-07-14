import type { ReconManifest, ScanResult, Finding, Severity } from '../types'

export class IntrudrApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'IntrudrApiError' }
}

const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info']
function normSeverity(s: unknown): Severity {
  const v = String(s ?? 'info').toLowerCase()
  return (SEVERITIES as string[]).includes(v) ? (v as Severity) : 'info'
}
function mapVulns(vulns: unknown): Finding[] {
  if (!Array.isArray(vulns)) return []
  return vulns.map((v) => {
    const x = v as Record<string, unknown>
    return { severity: normSeverity(x.severity), title: String(x.title ?? 'Finding'), affectedUrl: x.affectedUrl as string | undefined, description: x.description as string | undefined, remediation: x.remediation as string | undefined }
  })
}

export async function submitScan(
  a: { apiUrl: string; apiKey: string; target: string; depth: 'light' | 'full'; manifest: ReconManifest },
  fetchImpl: typeof globalThis.fetch = globalThis.fetch,
): Promise<{ id: string; reportUrl: string | null }> {
  const res = await fetchImpl(`${a.apiUrl}/api/v1/ci-scans`, {
    method: 'POST',
    headers: { authorization: `Bearer ${a.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ target: a.target, depth: a.depth, manifest: a.manifest, acknowledged: true }),
  })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (res.status === 401) throw new IntrudrApiError('Invalid IntrudR API key.', 401)
  if (res.status === 402) throw new IntrudrApiError(`${body.error ?? 'Paid plan required'} — ${body.upgrade ?? a.apiUrl + '/pricing'}`, 402)
  if (res.status >= 400) throw new IntrudrApiError(String(body.error ?? `API error ${res.status}`), res.status)
  return { id: String(body.id), reportUrl: (body.reportUrl as string) ?? null }
}

export async function pollScan(
  a: { apiUrl: string; apiKey: string; id: string },
  opts: { intervalMs?: number; timeoutMs?: number; sleep?: (ms: number) => Promise<void>; fetchImpl?: typeof globalThis.fetch; onTick?: (status: string) => void } = {},
): Promise<ScanResult> {
  const interval = opts.intervalMs ?? 15_000
  const timeout = opts.timeoutMs ?? 20 * 60_000
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const res = await fetchImpl(`${a.apiUrl}/api/v1/scans/${a.id}`, { headers: { authorization: `Bearer ${a.apiKey}` } })
    if (res.status === 429) { await sleep(Number(res.headers.get('retry-after') ?? '60') * 1000); continue }
    if (res.status >= 400) throw new IntrudrApiError('Polling failed: ' + res.status, res.status)
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
    const status = String(body.status ?? 'PENDING')
    opts.onTick?.(status)
    if (status === 'FAILED') return { status, reportUrl: (body.reportUrl as string) ?? null, riskScore: (body.riskScore as number) ?? null, findings: [], failed: true }
    if (status === 'DONE') return { status, reportUrl: (body.reportUrl as string) ?? null, riskScore: (body.riskScore as number) ?? null, findings: mapVulns(body.vulnerabilities), reconNote: (body.recon as { rationale?: string } | null)?.rationale ?? null, failed: false }
    await sleep(interval)
  }
  throw new IntrudrApiError('Timed out waiting for external scan to finish.', 408)
}

export async function callAgentLLM(
  a: { apiUrl: string; apiKey: string; prompt: string; system?: string; operation: 'agent.reasoning' | 'agent.map' | 'agent.patch' },
  fetchImpl: typeof globalThis.fetch = globalThis.fetch,
): Promise<{ text: string; tokensCharged: number; tokensRemaining: number }> {
  const res = await fetchImpl(`${a.apiUrl}/api/v1/agent/llm`, {
    method: 'POST',
    headers: { authorization: `Bearer ${a.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: a.prompt, ...(a.system ? { system: a.system } : {}), operation: a.operation }),
  })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (res.status === 401) throw new IntrudrApiError('Invalid IntrudR API key.', 401)
  if (res.status === 402) throw new IntrudrApiError(String(body.error ?? 'API token allowance exhausted.'), 402)
  if (res.status === 429) throw new IntrudrApiError('Rate limited by the gateway. Retry shortly.', 429)
  if (res.status >= 400) throw new IntrudrApiError(String(body.error ?? `Gateway error ${res.status}`), res.status)
  return { text: String(body.text ?? ''), tokensCharged: Number(body.tokensCharged ?? 0), tokensRemaining: Number(body.tokensRemaining ?? 0) }
}
