import { describe, expect, it } from 'vitest'
import { boxStats, countOpacity, degreeDistributions, FULL_OPACITY_COUNT, MIN_OPACITY } from './degreeStats'
import { trackNotes } from './keyTracker'
import { replayFrom } from './replay'
import { getTuningGrid } from '../music/tuningGrids'
import { makeNotes } from './testing/synth'

describe('boxStats', () => {
  it('returns null for no values', () => {
    expect(boxStats([])).toBeNull()
  })

  it('computes quartiles with linear interpolation', () => {
    const s = boxStats([5, 1, 3, 2, 4])!
    expect(s).toMatchObject({ count: 5, min: 1, q1: 2, median: 3, q3: 4, max: 5, whiskerLow: 1, whiskerHigh: 5, outliers: [] })
  })

  it('separates outliers beyond 1.5 × IQR', () => {
    const s = boxStats([0, 1, 2, 3, 4, 100])!
    expect(s.outliers).toEqual([100])
    expect(s.whiskerHigh).toBe(4)
    expect(s.max).toBe(100)
  })
})

describe('degreeDistributions', () => {
  const grid = getTuningGrid('equal', 'major')

  it('groups offsets by scale degree', () => {
    // C major: alternate C sung 10¢ sharp and G sung 20¢ flat.
    const notes = trackNotes({ keyRef: 60, referenceRef: 60 }, makeNotes(8, (i) => (i % 2 ? 66.8 : 60.1)), grid).notes
    const dist = degreeDistributions(notes, 'key')
    expect(dist[0]!.count).toBe(4)
    expect(dist[7]!.count).toBe(4)
    expect(dist[4]).toBeNull()
    expect(dist[0]!.median).toBeGreaterThan(0)
    expect(dist[7]!.median).toBeLessThan(0)
  })

  it('counts a pitch under its degree in the key in force after a modulation', () => {
    // G sung throughout: a 5 in C major, then a 1 after modulating up to G major.
    const notes = trackNotes({ keyRef: 60, referenceRef: 60 }, makeNotes(10, () => 67), grid).notes
    const replayed = replayFrom(notes, 4, 7, grid).notes
    const dist = degreeDistributions(replayed, 'key')
    expect(dist[7]!.count).toBe(4)
    expect(dist[0]!.count).toBe(6)
  })

  it('ignores very short notes', () => {
    const notes = trackNotes({ keyRef: 60, referenceRef: 60 }, makeNotes(3, () => 60, 0.05), grid).notes
    expect(degreeDistributions(notes, 'key')[0]).toBeNull()
  })
})

describe('countOpacity', () => {
  it('is faint for one note and opaque for common degrees', () => {
    expect(countOpacity(0)).toBe(0)
    expect(countOpacity(1)).toBeCloseTo(MIN_OPACITY)
    expect(countOpacity(FULL_OPACITY_COUNT)).toBe(1)
    expect(countOpacity(100)).toBe(1)
    expect(countOpacity(5)).toBeGreaterThan(countOpacity(2))
  })
})
