import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { AnalysisModal } from './AnalysisModal'
import { trackNotes } from '../../tracking/keyTracker'
import { getTuningGrid } from '../../music/tuningGrids'
import { makeNotes } from '../../tracking/testing/synth'

beforeAll(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})

describe('AnalysisModal', () => {
  it('draws a row per scale degree with note counts', async () => {
    const pitches = [60, 60, 60, 64.1, 67, 61]
    const notes = trackNotes({ keyRef: 60, referenceRef: 60 }, makeNotes(6, (i) => pitches[i]), getTuningGrid('equal', 'major')).notes
    render(
      <MantineProvider>
        <AnalysisModal opened onClose={() => {}} notes={notes} mode="major" tuning="equal" />
      </MantineProvider>,
    )
    expect(await screen.findByText('Intonation by scale degree')).toBeTruthy()
    expect(screen.getByText(/n=3/)).toBeTruthy()
    // Diatonic degrees always shown; the sung ♭2 is added; unsung ones say so.
    expect(screen.getByText('♭2')).toBeTruthy()
    expect(screen.queryByText('♭3')).toBeNull()
    expect(screen.getAllByText('not sung').length).toBe(4)
  })
})
