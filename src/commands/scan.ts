import { resolveConfig } from '../config'
import { buildDeepManifest } from '../report/deep-report'
import { submitScan, pollScan } from '../api/client'
import type { ScanResult } from '../types'

export interface RunScanDeps {
  workdir: string; target: string; depth: 'light' | 'full'; config: { apiUrl: string; apiKey: string }
  buildManifest: typeof buildDeepManifest; submit: typeof submitScan; poll: typeof pollScan; log?: (m: string) => void
}

export async function runScan(d: RunScanDeps): Promise<ScanResult> {
  const log = d.log ?? (() => {})
  log('Reading local source → building deep report…')
  const manifest = d.buildManifest(d.workdir)
  log(`Manifest: ${manifest.routeDetails?.length ?? 0} routes, ${manifest.dataSinks?.length ?? 0} sink patterns, ${manifest.secretsCount} secret-shaped lines.`)
  log('Submitting grey-box scan…')
  const sub = await d.submit({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, target: d.target, depth: d.depth, manifest })
  log(`Scan ${sub.id} created — war room: ${sub.reportUrl}. Polling…`)
  const result = await d.poll({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, id: sub.id }, { onTick: (s) => log(`  status: ${s}`) })
  return result
}

export async function scan(url: string | undefined, opts: { depth: 'light' | 'full' }): Promise<void> {
  if (!url) { console.error('Usage: intrudr scan <url>'); process.exitCode = 1; return }
  try {
    const config = resolveConfig()
    const result = await runScan({ workdir: process.cwd(), target: url, depth: opts.depth === 'full' ? 'full' : 'light', config, buildManifest: buildDeepManifest, submit: submitScan, poll: pollScan, log: (m) => console.log(m) })
    if (result.failed) { console.error('Scan failed on the engine. See the war room:', result.reportUrl); process.exitCode = 1; return }
    console.log(`\nRisk score: ${result.riskScore ?? 'n/a'} — ${result.findings.length} findings`)
    for (const f of result.findings) console.log(`  [${f.severity.toUpperCase()}] ${f.title}${f.affectedUrl ? ' — ' + f.affectedUrl : ''}`)
    console.log(`\nReport: ${result.reportUrl}`)
  } catch (err) { console.error(err instanceof Error ? err.message : String(err)); process.exitCode = 1 }
}
