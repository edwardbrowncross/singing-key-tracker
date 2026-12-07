import type { TrackedNote } from './types'

/** Five-number summary plus Tukey whiskers (1.5 × IQR) and the points beyond them. */
export interface BoxStats {
  count: number
  min: number
  q1: number
  median: number
  q3: number
  max: number
  /** Most extreme values within 1.5 × IQR of the box. */
  whiskerLow: number
  whiskerHigh: number
  /** Values beyond the whiskers. */
  outliers: number[]
}

/**
 * Which offset to analyse:
 * - `key`: from the nearest degree of the (drifting) key centre — intonation within the key.
 * - `reference`: from where the note should be in the start key (or modulated key) — includes drift.
 */
export type OffsetMeasure = 'key' | 'reference'

/** Notes shorter than this are too brief for a reliable pitch (the tracker ignores them too). */
export const MIN_ANALYSIS_DURATION = 0.1

/** Linear-interpolated quantile of sorted values (q in 0–1). */
export function quantile(sorted: readonly number[], q: number): number {
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

export function boxStats(values: readonly number[]): BoxStats | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const q1 = quantile(sorted, 0.25)
  const q3 = quantile(sorted, 0.75)
  const iqr = q3 - q1
  const lowFence = q1 - 1.5 * iqr
  const highFence = q3 + 1.5 * iqr
  const inside = sorted.filter((v) => v >= lowFence && v <= highFence)
  return {
    count: sorted.length,
    min: sorted[0],
    q1,
    median: quantile(sorted, 0.5),
    q3,
    max: sorted[sorted.length - 1],
    whiskerLow: inside[0],
    whiskerHigh: inside[inside.length - 1],
    outliers: sorted.filter((v) => v < lowFence || v > highFence),
  }
}

/**
 * Offset distribution for each chromatic degree (index 0–11). Degrees are those
 * assigned by the tracker against the key in force when each note was sung, so
 * after a modulation a pitch is counted under its degree in the new key.
 */
export function degreeDistributions(notes: readonly TrackedNote[], measure: OffsetMeasure): (BoxStats | null)[] {
  const values: number[][] = Array.from({ length: 12 }, () => [])
  for (const note of notes) {
    if (note.endTime - note.startTime < MIN_ANALYSIS_DURATION) continue
    values[note.degree].push(measure === 'key' ? note.offsetCents : note.colourCents)
  }
  return values.map(boxStats)
}

/** Number of notes at which a degree's plot is drawn fully opaque. */
export const FULL_OPACITY_COUNT = 10
export const MIN_OPACITY = 0.15

/** Opacity for a degree's plot: faint for rarely sung degrees, opaque from `FULL_OPACITY_COUNT` notes. */
export function countOpacity(count: number): number {
  if (count <= 0) return 0
  return MIN_OPACITY + (1 - MIN_OPACITY) * Math.min(1, (count - 1) / (FULL_OPACITY_COUNT - 1))
}
