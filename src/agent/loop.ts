import type { ReconManifest, Finding } from '../types'
import type { submitScan, pollScan } from '../api/client'
import type { mapFinding, Mapping } from './map'
import type { generatePatch, Patch } from './patch'
import type { applyEdit } from './tools'

export class BudgetExceeded extends Error { constructor(m: string) { super(m); this.name = 'BudgetExceeded' } }

export interface SecureStepEvent { phase: 'report' | 'scan' | 'map' | 'patch' | 'checkpoint' | 'apply' | 'verify' | 'done'; message: string; finding?: Finding; patch?: Patch; mapping?: Mapping }

export interface SecureLoopDeps {
  workdir: string; target: string; depth: 'light' | 'full'; config: { apiUrl: string; apiKey: string }
  budgetTokens: number; maxRounds?: number
  buildManifest: (w: string) => ReconManifest
  submit: typeof submitScan; poll: typeof pollScan
  map: typeof mapFinding; patch: typeof generatePatch; apply: typeof applyEdit
  approve: (p: Patch) => Promise<boolean>
  emit?: (e: SecureStepEvent) => void
}

export async function secureLoop(d: SecureLoopDeps): Promise<{ patched: number; remaining: number; secured: boolean }> {
  const emit = d.emit ?? (() => {})
  const maxRounds = d.maxRounds ?? 3
  let spent = 0
  const guard = () => { if (spent >= d.budgetTokens) throw new BudgetExceeded(`Token budget ${d.budgetTokens} reached — stopping to protect your allowance.`) }

  emit({ phase: 'report', message: 'Building deep local report…' })
  const manifest = d.buildManifest(d.workdir)

  let patched = 0
  let lastFindings: Finding[] = []
  for (let round = 0; round < maxRounds; round++) {
    emit({ phase: 'scan', message: `Round ${round + 1}: submitting grey-box scan…` })
    const sub = await d.submit({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, target: d.target, depth: d.depth, manifest })
    const result = await d.poll({ apiUrl: d.config.apiUrl, apiKey: d.config.apiKey, id: sub.id }, {})
    lastFindings = result.findings
    if (result.failed) { emit({ phase: 'done', message: `Scan failed on the engine: ${result.reportUrl}` }); break }
    if (result.findings.length === 0) { emit({ phase: 'done', message: 'No findings — target is clean.' }); return { patched, remaining: 0, secured: true } }

    let appliedThisRound = 0
    for (const finding of result.findings) {
      guard()
      emit({ phase: 'map', message: `Mapping: ${finding.title}`, finding })
      const mapping = await d.map({ workdir: d.workdir, config: d.config, finding, grep: (await import('./tools')).grepTool, call: (await import('../api/client')).callAgentLLM })
      if (!mapping.confident || !mapping.file) { emit({ phase: 'map', message: `Skipped (no confident source mapping): ${finding.title}`, finding }); continue }
      guard()
      emit({ phase: 'patch', message: `Patching ${mapping.file}`, finding, mapping })
      const patch = await d.patch({ workdir: d.workdir, config: d.config, finding, mapping, read: (await import('./tools')).readFileTool, call: (await import('../api/client')).callAgentLLM })
      emit({ phase: 'checkpoint', message: `Review patch for ${mapping.file}`, patch, finding })
      const ok = await d.approve(patch)
      if (!ok) { emit({ phase: 'checkpoint', message: `Rejected: ${mapping.file}`, patch }); continue }
      d.apply(d.workdir, patch.path, patch.newContent)
      patched++; appliedThisRound++
      emit({ phase: 'apply', message: `Applied ${patch.path}`, patch })
    }

    if (appliedThisRound === 0) { emit({ phase: 'done', message: 'No further patches applied this round.' }); break }
    emit({ phase: 'verify', message: 'Deploy your changes, then re-scanning to verify…' })
  }
  return { patched, remaining: lastFindings.length, secured: lastFindings.length === 0 }
}
