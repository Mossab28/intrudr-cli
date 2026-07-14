import React, { useState, useEffect } from 'react'
import { Box, Text, useApp, useInput } from 'ink'
import type { SecureStepEvent } from '../agent/loop'
import type { Patch } from '../agent/patch'
import { severityColor, phaseCursor, colorizeDiff } from './render'
import { THEME } from './theme'

export interface AppProps {
  run: (approve: (p: Patch) => Promise<boolean>, emit: (e: SecureStepEvent) => void) => Promise<{ patched: number; remaining: number; secured: boolean }>
}

export function App({ run }: AppProps) {
  const { exit } = useApp()
  const [log, setLog] = useState<string[]>([])
  const [phase, setPhase] = useState<SecureStepEvent['phase']>('report')
  const [pending, setPending] = useState<{ patch: Patch; resolve: (v: boolean) => void } | null>(null)
  const [summary, setSummary] = useState<string | null>(null)

  useInput((input) => {
    if (!pending) return
    if (input.toLowerCase() === 'y') { pending.resolve(true); setPending(null) }
    if (input.toLowerCase() === 'n') { pending.resolve(false); setPending(null) }
  })

  useEffect(() => {
    const emit = (e: SecureStepEvent) => { setPhase(e.phase); setLog((l) => [...l.slice(-14), e.message]) }
    const approve = (patch: Patch) => new Promise<boolean>((resolve) => setPending({ patch, resolve }))
    run(approve, emit)
      .then((r) => { setSummary(r.secured ? `SECURED — ${r.patched} patch(es) applied, 0 findings remain.` : `${r.patched} patch(es) applied, ${r.remaining} finding(s) remain. Deploy + re-run to continue.`) })
      .catch((err: Error) => setSummary(`Stopped: ${err.message}`))
      .finally(() => setTimeout(() => exit(), 50))
  }, [])

  return (
    <Box flexDirection="column">
      <Text color={THEME.accent}>▚ IntrudR — securing your app</Text>
      <Text color={THEME.dim}>{phaseCursor(phase)}</Text>
      <Box flexDirection="column" marginTop={1}>{log.map((l, i) => <Text key={i} color="white">  {l}</Text>)}</Box>
      {pending && (
        <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor={THEME.accent} paddingX={1}>
          <Text color={THEME.accent}>Patch: {pending.patch.path}</Text>
          <Text color={THEME.dim}>{pending.patch.explanation}</Text>
          {colorizeDiff(pending.patch.diff).slice(0, 40).map((p, i) => <Text key={i} color={p.color}>{p.text}</Text>)}
          <Text color={THEME.accent}>Apply this patch? [y/n]</Text>
        </Box>
      )}
      {summary && <Text color={severityColor('info')}>{'\n' + summary}</Text>}
    </Box>
  )
}
