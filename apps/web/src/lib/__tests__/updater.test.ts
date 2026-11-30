import { describe, expect, it } from 'vitest'
import { compareVersions, parseVersion } from '../updater'

describe('updater version comparison', () => {
  it('parses semver strings with or without leading v and prerelease suffix', () => {
    expect(parseVersion('v0.1.0')).toEqual([0, 1, 0])
    expect(parseVersion('1.12.3')).toEqual([1, 12, 3])
    expect(parseVersion('v2.0.1-beta.1')).toEqual([2, 0, 1])
    expect(parseVersion('0.2')).toEqual([0, 2, 0])
  })

  it('compares semantic versions accurately', () => {
    expect(compareVersions('0.2.0', '0.1.0')).toBeGreaterThan(0)
    expect(compareVersions('v0.1.1', '0.1.0')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0', '0.9.9')).toBeGreaterThan(0)
    expect(compareVersions('v0.1.0', '0.1.0')).toBe(0)
    expect(compareVersions('0.1.0', '0.2.0')).toBeLessThan(0)
  })
})
