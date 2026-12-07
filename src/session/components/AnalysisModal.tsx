import { Group, Modal, SegmentedControl, Stack, Text } from '@mantine/core'
import { useMemo, useState } from 'react'
import { DEGREE_LABELS } from '../../music/keys'
import { getTuningGrid } from '../../music/tuningGrids'
import { countOpacity, degreeDistributions, FULL_OPACITY_COUNT, type BoxStats, type OffsetMeasure } from '../../tracking/degreeStats'
import type { TrackedNote } from '../../tracking/types'
import type { Mode, Tuning } from '../../types'
import { centsToColour, formatCents } from './colourScale'

interface AnalysisModalProps {
  opened: boolean
  onClose: () => void
  notes: readonly TrackedNote[]
  mode: Mode
  tuning: Tuning
}

/** Post-session analysis: per-scale-degree box plots of pitch offset. */
export function AnalysisModal({ opened, onClose, notes, mode, tuning }: AnalysisModalProps) {
  const [measure, setMeasure] = useState<OffsetMeasure>('key')
  const distributions = useMemo(() => degreeDistributions(notes, measure), [notes, measure])
  const grid = getTuningGrid(tuning, mode)
  // Always show the scale's own degrees; accidentals only when they were sung.
  const degrees = grid.map((_, d) => d).filter((d) => grid[d].weight === 1 || distributions[d] !== null)

  return (
    <Modal opened={opened} onClose={onClose} title="Intonation by scale degree" size="xl" centered>
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Text size="sm" c="dimmed" maw={460}>
            Each row is a scale degree of the key in force when the note was sung, so after a key change notes
            count under their degree in the new key. Fainter plots have fewer notes (opaque from {FULL_OPACITY_COUNT}).
          </Text>
          <SegmentedControl
            size="xs"
            value={measure}
            onChange={(v) => setMeasure(v as OffsetMeasure)}
            data={[
              { value: 'key', label: 'vs key centre' },
              { value: 'reference', label: 'vs start key' },
            ]}
          />
        </Group>
        <Text size="xs" c="dimmed">
          {measure === 'key'
            ? 'Offset from the degree relative to the tracked (drifting) key centre: intonation within the key.'
            : 'Offset from where the note should be in the starting key (plus any key changes): includes drift.'}
        </Text>
        <BoxPlotChart degrees={degrees} distributions={distributions} />
      </Stack>
    </Modal>
  )
}

const WIDTH = 720
const ROW_HEIGHT = 34
const LEFT = 44
const RIGHT = 120
const TOP = 8
const AXIS_HEIGHT = 40
const BOX_HALF = 9
const TICK_STEPS = [5, 10, 20, 25, 50, 100, 200, 500]

function axisRange(stats: readonly (BoxStats | null)[]): { lo: number; hi: number; step: number } {
  let lo = -50
  let hi = 50
  for (const s of stats) {
    if (!s) continue
    lo = Math.min(lo, s.min)
    hi = Math.max(hi, s.max)
  }
  const step = TICK_STEPS.find((st) => (hi - lo) / st <= 10) ?? 1000
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step }
}

interface BoxPlotChartProps {
  /** Chromatic degrees to show, ascending (drawn bottom to top). */
  degrees: readonly number[]
  distributions: readonly (BoxStats | null)[]
}

function BoxPlotChart({ degrees, distributions }: BoxPlotChartProps) {
  const { lo, hi, step } = axisRange(degrees.map((d) => distributions[d]))
  const plotWidth = WIDTH - LEFT - RIGHT
  const plotHeight = degrees.length * ROW_HEIGHT
  const height = TOP + plotHeight + AXIS_HEIGHT
  const x = (cents: number) => LEFT + ((cents - lo) / (hi - lo)) * plotWidth
  // Highest degree at the top, like pitch on the timeline.
  const rowY = (i: number) => TOP + (degrees.length - 1 - i + 0.5) * ROW_HEIGHT
  const ticks: number[] = []
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(t)

  const text = 'var(--mantine-color-text)'
  const dimmed = 'var(--mantine-color-dimmed)'
  const grid = 'var(--mantine-color-default-border)'

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      width="100%"
      role="img"
      aria-label="Box plots of pitch offset in cents for each scale degree"
      style={{ display: 'block', fontFamily: 'var(--mantine-font-family)' }}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={TOP} y2={TOP + plotHeight} stroke={t === 0 ? centsToColour(0) : grid} strokeWidth={t === 0 ? 2 : 1} />
          <text x={x(t)} y={TOP + plotHeight + 16} fontSize={11} fill={dimmed} textAnchor="middle">{formatCents(t)}</text>
        </g>
      ))}
      <text x={LEFT} y={TOP + plotHeight + 34} fontSize={11} fill={dimmed}>← flat</text>
      <text x={LEFT + plotWidth} y={TOP + plotHeight + 34} fontSize={11} fill={dimmed} textAnchor="end">sharp →</text>
      <text x={LEFT + plotWidth / 2} y={TOP + plotHeight + 34} fontSize={11} fill={dimmed} textAnchor="middle">pitch offset (cents)</text>

      {degrees.map((degree, i) => {
        const y = rowY(i)
        const s = distributions[degree]
        return (
          <g key={degree}>
            <line x1={LEFT} x2={LEFT + plotWidth} y1={y + ROW_HEIGHT / 2} y2={y + ROW_HEIGHT / 2} stroke={grid} strokeOpacity={0.5} />
            <text x={LEFT - 12} y={y} fontSize={14} fontWeight={600} fill={s ? text : dimmed} textAnchor="end" dominantBaseline="central">
              {DEGREE_LABELS[degree]}
            </text>
            {s ? <DegreeBox stats={s} y={y} x={x} text={text} /> : (
              <text x={LEFT + plotWidth + 10} y={y} fontSize={11} fill={dimmed} dominantBaseline="central">not sung</text>
            )}
            {s && (
              <text x={LEFT + plotWidth + 10} y={y} fontSize={11} fill={dimmed} dominantBaseline="central">
                n={s.count} · {formatCents(s.median)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function DegreeBox({ stats: s, y, x, text }: { stats: BoxStats; y: number; x: (c: number) => number; text: string }) {
  const colour = centsToColour(s.median)
  return (
    <g opacity={countOpacity(s.count)}>
      <title>
        {`n = ${s.count}\nmedian ${formatCents(s.median)}\nquartiles ${formatCents(s.q1)} to ${formatCents(s.q3)}\nrange ${formatCents(s.min)} to ${formatCents(s.max)}`}
      </title>
      {/* Whiskers */}
      <line x1={x(s.whiskerLow)} x2={x(s.q1)} y1={y} y2={y} stroke={text} />
      <line x1={x(s.q3)} x2={x(s.whiskerHigh)} y1={y} y2={y} stroke={text} />
      <line x1={x(s.whiskerLow)} x2={x(s.whiskerLow)} y1={y - BOX_HALF / 2} y2={y + BOX_HALF / 2} stroke={text} />
      <line x1={x(s.whiskerHigh)} x2={x(s.whiskerHigh)} y1={y - BOX_HALF / 2} y2={y + BOX_HALF / 2} stroke={text} />
      {/* Box (at least 2px wide so a single note is visible) */}
      <rect
        x={Math.min(x(s.q1), x(s.median) - 1)}
        y={y - BOX_HALF}
        width={Math.max(2, x(s.q3) - x(s.q1))}
        height={BOX_HALF * 2}
        fill={colour}
        stroke={text}
        rx={2}
      />
      <line x1={x(s.median)} x2={x(s.median)} y1={y - BOX_HALF} y2={y + BOX_HALF} stroke={text} strokeWidth={2.5} />
      {s.outliers.map((o, k) => (
        <circle key={k} cx={x(o)} cy={y} r={2.5} fill="none" stroke={text} />
      ))}
    </g>
  )
}
