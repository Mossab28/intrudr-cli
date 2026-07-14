import { describe, it, expect } from 'vitest'
import { buildProgram } from '../src/index'

describe('cli program', () => {
  it('registers the four MVP commands', () => {
    const program = buildProgram()
    const names = program.commands.map((c) => c.name()).sort()
    expect(names).toEqual(['login', 'scan', 'secure', 'status'])
  })
  it('sets version 0.1.0', () => {
    expect(buildProgram().version()).toBe('0.1.0')
  })
})
