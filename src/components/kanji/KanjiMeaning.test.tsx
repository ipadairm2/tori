import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { KanjiEntry } from '@/lib/data/types'
import type { Gloss } from '@/lib/tori/gloss'

let mockGloss: Gloss = 'en'

vi.mock('@/lib/tori/gloss', () => ({
  useGloss: () => mockGloss,
  getGloss: () => mockGloss,
}))

const { HanVietTag, KanjiMeaning } = await import('./KanjiMeaning')

const sampleKanji = (extra: Partial<KanjiEntry> = {}): KanjiEntry => ({
  char: '水',
  meanings: ['water'],
  on: ['スイ'],
  kun: ['みず'],
  strokes: 4,
  grade: 1,
  freq: 223,
  jlpt: 5,
  hv: 'THỦY',
  ...extra,
})

describe('KanjiMeaning & HanVietTag strict language separation', () => {
  it('in English mode renders English meanings only and hides Hán Việt', () => {
    mockGloss = 'en'
    const html = renderToStaticMarkup(<KanjiMeaning entry={sampleKanji()} detail />)
    expect(html).toContain('water')
    expect(html).not.toContain('THỦY')
    expect(renderToStaticMarkup(<HanVietTag hv="THỦY" />)).toBe('')
  })

  it('in Vietnamese mode renders Hán Việt + Vietnamese meaning and never renders meaningsEn', () => {
    mockGloss = 'vi'
    const entry = sampleKanji({
      meanings: ['nước'],
      meaningsEn: ['water', 'liquid'],
      hv: 'THỦY',
    })
    const html = renderToStaticMarkup(<KanjiMeaning entry={entry} detail />)
    expect(html).toContain('THỦY')
    expect(html).toContain('nước')
    expect(html).not.toContain('water')
    expect(html).not.toContain('liquid')
  })
})
