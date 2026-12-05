import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { WordSense } from '@/lib/data/types'
import type { Gloss } from '@/lib/tori/gloss'

let mockGloss: Gloss = 'en'

vi.mock('@/lib/tori/gloss', () => ({
  useGloss: () => mockGloss,
  getGloss: () => mockGloss,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

const { MeaningsAccordion } = await import('./MeaningsAccordion')

describe('MeaningsAccordion strict EN/VI separation', () => {
  it('in Vietnamese mode never renders glossEn under translated Vietnamese senses', () => {
    mockGloss = 'vi'
    const senses: WordSense[] = [
      {
        gloss: ['trọng đại, nghiêm trọng, quan trọng'],
        glossEn: ['serious', 'important', 'significant'],
        examples: [],
      },
    ]
    const html = renderToStaticMarkup(
      <MeaningsAccordion senses={senses} vi="trọng đại, nghiêm trọng, quan trọng" />,
    )
    expect(html).toContain('trọng đại, nghiêm trọng, quan trọng')
    expect(html).not.toContain('serious')
    expect(html).not.toContain('important')
    expect(html).not.toContain('Nghĩa tiếng Anh')
    // does not duplicate identical vi header above sense 1
    expect(html.match(/trọng đại, nghiêm trọng, quan trọng/g)?.length).toBe(1)
  })

  it('in Vietnamese mode hides untranslated English senses when vi exists and keeps vi examples', () => {
    mockGloss = 'vi'
    const senses: WordSense[] = [
      {
        gloss: ['to attend', 'to participate'],
        examples: [
          { ja: '会議に出る。', en: 'Attend a meeting.', vi: 'Tham dự cuộc họp.' },
          { ja: '外に出る。', en: 'Go outside.' },
        ],
      },
    ]
    const html = renderToStaticMarkup(<MeaningsAccordion senses={senses} vi="tham dự" />)
    expect(html).toContain('tham dự')
    expect(html).toContain('Tham dự cuộc họp.')
    expect(html).not.toContain('Nghĩa tiếng Anh')
    expect(html).not.toContain('to attend')
    expect(html).not.toContain('Attend a meeting.')
    expect(html).not.toContain('Go outside.')
  })

  it('in English mode renders English senses only and never renders vi', () => {
    mockGloss = 'en'
    const senses: WordSense[] = [
      {
        gloss: ['serious', 'important'],
        examples: [],
      },
    ]
    const html = renderToStaticMarkup(<MeaningsAccordion senses={senses} vi="nghiêm trọng" />)
    expect(html).toContain('serious')
    expect(html).not.toContain('nghiêm trọng')
  })
})
