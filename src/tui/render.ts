import type { Severity } from '../types'
import type { SecureStepEvent } from '../agent/loop'
import { THEME } from './theme'

const ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info']

export function severityColor(s: Severity): string { return (THEME as Record<string, string>)[s] ?? THEME.info }

export function findingsMatrixRows(findings: { severity: Severity; title: string }[]): { severity: Severity; count: number }[] {
  const counts = new Map<Severity, number>()
  for (const f of findings) counts.set(f.severity, (counts.get(f.severity) ?? 0) + 1)
  return ORDER.filter((s) => counts.has(s)).map((s) => ({ severity: s, count: counts.get(s)! }))
}

const PHASES: SecureStepEvent['phase'][] = ['report', 'scan', 'map', 'patch', 'checkpoint', 'apply', 'verify', 'done']
export function phaseCursor(current: SecureStepEvent['phase']): string {
  return PHASES.map((p) => (p === current ? `▸ ${p}` : p)).join(' ─ ')
}

export function colorizeDiff(diff: string): { text: string; color: string }[] {
  return diff.split('\n').filter((l) => l.length > 0).map((line) => {
    if (line.startsWith('+++') || line.startsWith('---')) return { text: line, color: 'gray' }
    if (line.startsWith('@@')) return { text: line, color: 'cyan' }
    if (line.startsWith('+')) return { text: line, color: 'green' }
    if (line.startsWith('-')) return { text: line, color: 'red' }
    return { text: line, color: 'white' }
  })
}
