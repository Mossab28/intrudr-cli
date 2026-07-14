import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { ReconManifest } from '../types'
import { detectStack, collectRoutes, collectAuthFlow, collectDataSinks, countSecrets } from './collectors'

const SKIP = new Set(['node_modules', '.git', 'dist', '.next', 'coverage'])

export function listRepoFiles(workdir: string): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    let entries: string[]
    try { entries = readdirSync(dir) } catch { return }
    for (const e of entries) {
      if (SKIP.has(e)) continue
      const full = join(dir, e)
      let st
      try { st = statSync(full) } catch { continue }
      if (st.isDirectory()) walk(full)
      else out.push(relative(workdir, full))
    }
  }
  walk(workdir)
  return out
}

export function readDeps(workdir: string): { name: string; version: string }[] {
  try {
    const pkg = JSON.parse(readFileSync(join(workdir, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> }
    return Object.entries(pkg.dependencies ?? {}).map(([name, version]) => ({ name, version }))
  } catch { return [] }
}

export function buildDeepManifest(workdir: string): ReconManifest {
  const files = listRepoFiles(workdir)
  const deps = readDeps(workdir)
  const pkgMap = Object.fromEntries(deps.map((d) => [d.name, d.version]))
  const routeDetails = collectRoutes(workdir, files)
  const authFlow = collectAuthFlow(workdir, files)
  const dataSinks = collectDataSinks(workdir, files)
  return {
    stack: detectStack(files, pkgMap),
    routes: routeDetails.map((r) => r.path),
    deps,
    authHints: authFlow ? [authFlow] : [],
    secretsCount: countSecrets(workdir, files),
    ...(routeDetails.length ? { routeDetails } : {}),
    ...(authFlow ? { authFlow } : {}),
    ...(dataSinks.length ? { dataSinks } : {}),
  }
}
