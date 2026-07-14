import { createPatch } from 'diff'
import type { Finding } from '../types'
import type { Mapping } from './map'
import type { readFileTool } from './tools'
import type { callAgentLLM } from '../api/client'

export interface Patch { path: string; oldContent: string; newContent: string; diff: string; explanation: string }

export function buildPatchPrompt(finding: Finding, mapping: Mapping, file: { path: string; content: string }): { system: string; prompt: string } {
  const system = 'You are a senior security engineer writing a minimal, correct fix. Reply with ONLY a JSON object: {"newContent":string,"explanation":string}. newContent is the ENTIRE file with the vulnerability fixed and nothing else changed. Keep the existing style. Do not add comments explaining the fix. Do not touch unrelated code.'
  const prompt = `FINDING\nseverity: ${finding.severity}\ntitle: ${finding.title}\nremediation hint: ${finding.remediation ?? 'n/a'}\n\nRESPONSIBLE LOCATION\n${mapping.file}:${mapping.line ?? '?'} — ${mapping.rationale}\n\nCURRENT FILE (${file.path})\n\`\`\`\n${file.content}\n\`\`\`\n\nReturn the JSON with the fully fixed file now.`
  return { system, prompt }
}

export function parsePatchReply(text: string): { newContent: string; explanation: string } {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = (fenced ? fenced[1] : text).trim()
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}')
  const json = start >= 0 && end > start ? raw.slice(start, end + 1) : raw
  const o = JSON.parse(json) as Record<string, unknown>
  return { newContent: String(o.newContent ?? ''), explanation: String(o.explanation ?? '') }
}

export function computeDiff(path: string, oldContent: string, newContent: string): string {
  return createPatch(path, oldContent, newContent, 'before', 'after')
}

export async function generatePatch(deps: {
  workdir: string; config: { apiUrl: string; apiKey: string }; finding: Finding; mapping: Mapping
  read: typeof readFileTool; call: typeof callAgentLLM; log?: (m: string) => void
}): Promise<Patch> {
  const file = deps.read(deps.workdir, deps.mapping.file)
  const { system, prompt } = buildPatchPrompt(deps.finding, deps.mapping, file)
  deps.log?.(`Generating patch for ${deps.mapping.file}…`)
  const res = await deps.call({ apiUrl: deps.config.apiUrl, apiKey: deps.config.apiKey, prompt, system, operation: 'agent.patch' }, undefined)
  const { newContent, explanation } = parsePatchReply(res.text)
  if (!newContent.trim()) throw new Error('Gateway returned an empty patch.')
  return { path: deps.mapping.file, oldContent: file.content, newContent, diff: computeDiff(deps.mapping.file, file.content, newContent), explanation }
}
