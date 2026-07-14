export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'

export interface Finding {
  severity: Severity
  title: string
  affectedUrl?: string
  description?: string
  remediation?: string
}

export interface ScanResult {
  status: string
  reportUrl: string | null
  riskScore: number | null
  findings: Finding[]
  reconNote?: string | null
  failed: boolean
}

export interface ReconManifest {
  stack: string[]
  routes: string[]
  deps: { name: string; version: string; vuln?: boolean }[]
  authHints?: string[]
  secretsCount: number
  routeDetails?: { path: string; methods?: string[]; params?: string[]; auth?: boolean }[]
  authFlow?: string
  dataSinks?: string[]
}
