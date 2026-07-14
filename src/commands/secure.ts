import React from 'react'
import { render } from 'ink'
import { resolveConfig } from '../config'
import { buildDeepManifest } from '../report/deep-report'
import { submitScan, pollScan, callAgentLLM } from '../api/client'
import { mapFinding } from '../agent/map'
import { generatePatch } from '../agent/patch'
import { applyEdit, grepTool, readFileTool } from '../agent/tools'
import { secureLoop, BudgetExceeded } from '../agent/loop'
import { App } from '../tui/App'
import type { Patch } from '../agent/patch'
import type { SecureStepEvent } from '../agent/loop'

export async function secure(url: string | undefined, opts: { depth: string; budget: string }): Promise<void> {
  if (!url) { console.error('Usage: intrudr secure <url>'); process.exitCode = 1; return }
  let config
  try { config = resolveConfig() } catch (e) { console.error((e as Error).message); process.exitCode = 1; return }
  const budgetTokens = Number(opts.budget) || 2_000_000
  let spent = 0
  const guardCost = (charged: number) => { spent += charged; if (spent >= budgetTokens) throw new BudgetExceeded(`Token budget ${budgetTokens} reached.`) }

  // Wrap the gateway so every call accrues cost toward the session cap.
  const meteredCall: typeof callAgentLLM = async (a, f) => { const r = await callAgentLLM(a, f); guardCost(r.tokensCharged); return r }

  const run = (approve: (p: Patch) => Promise<boolean>, emit: (e: SecureStepEvent) => void) =>
    secureLoop({
      workdir: process.cwd(), target: url, depth: opts.depth === 'full' ? 'full' : 'light', config, budgetTokens,
      buildManifest: buildDeepManifest, submit: submitScan, poll: pollScan,
      map: (d) => mapFinding({ ...d, grep: grepTool, call: meteredCall }),
      patch: (d) => generatePatch({ ...d, read: readFileTool, call: meteredCall }),
      apply: applyEdit, approve, emit,
    })

  render(React.createElement(App, { run }))
}
