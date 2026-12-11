import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { GrammarIndex } from '@/lib/tori/types'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, params }: { children?: React.ReactNode; params?: { chapter: string } }) => (
    <a data-chapter={params?.chapter}>{children}</a>
  ),
}))

const index = {
  g_044: { ch: 3, level: 'N5', num: '044', pattern: 'Vます/Vました', meaning: { en: 'Polite verb', vi: 'Động từ lịch sự' }, slug: 'masu' },
} as unknown as GrammarIndex

vi.mock('@/lib/tori/grammar-index', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/tori/grammar-index')>()),
  useGrammarIndex: () => index,
}))

const { VerbChainParts } = await import('./VerbChainParts')

describe('VerbChainParts', () => {
  const html = renderToStaticMarkup(
    <VerbChainParts
      parts={[
        { surface: '食べ', reading: 'たべ', base: '食べる' },
        { surface: 'ませ', reading: 'ませ', base: 'ます', label: 'Polite', grammar: ['g_044'] },
      ]}
    />,
  )
  it('shows each piece with its dictionary form and label', () => {
    expect(html).toContain('食べる')
    expect(html).toContain('ます')
    expect(html).toContain('Polite')
  })
  it('links the grammar point of an ending to its course chapter', () => {
    expect(html).toContain('data-chapter="3"')
  })
  it('never calls an ending "not in the dictionary"', () => {
    expect(html).not.toContain('not in the dictionary')
  })
})
