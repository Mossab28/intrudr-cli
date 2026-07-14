import { resolveConfig } from '../config'
import { pollScan } from '../api/client'
import { findingsMatrixRows, severityColor } from '../tui/render'

export async function status(scanId: string): Promise<void> {
  try {
    const config = resolveConfig()
    const r = await pollScan({ apiUrl: config.apiUrl, apiKey: config.apiKey, id: scanId }, { timeoutMs: 1, sleep: async () => {} })
    console.log(`Scan ${scanId} — status via war room`)
    console.log(`Risk score: ${r.riskScore ?? 'n/a'}`)
    for (const row of findingsMatrixRows(r.findings)) console.log(`  ${row.severity.toUpperCase().padEnd(9)} ${row.count}`)
    console.log(`Report: ${r.reportUrl}`)
    void severityColor // reserved for a future colored TUI status
  } catch (err) { console.error(err instanceof Error ? err.message : String(err)); process.exitCode = 1 }
}
