import { describe, expect, it, vi } from 'vitest'
import type { VocabEntry } from '@/lib/data/types'
import { DEFAULT_VOCAB_CONFIG } from '@/lib/quiz/vocab-config'
import { wordGloss } from '@/components/verbs/word-gloss'
import { generateLocalizedVocabSession } from './vocab-session'
import { loadLastVocabConfig, parseVocabConfig, sanitizeVocabSearch } from './vocab-config'

const word = (id: string, vi?: string): VocabEntry => ({
  id, vi, kanji: id, kana: id, romaji: '', furigana: [], gloss: ['English ' + id],
  jlpt: 5, pos: 'noun', common: true, examples: [], senses: [], kanjiChars: [],
})

describe('quiz meaning language', () => {
  it('includes course expressions and preserves explicit word-type filters through URL parsing', () => {
    expect(parseVocabConfig({ chapters: 1 }).pos).toContain('expression')
    const search = sanitizeVocabSearch({ chapters: 1, pos: 'expression,interjection' })
    expect(parseVocabConfig(search).pos).toEqual(['expression', 'interjection'])
    expect(parseVocabConfig({}).pos).toEqual(DEFAULT_VOCAB_CONFIG.pos)
  })

  it('restores saved expression filters and recovers from a corrupt saved configuration', () => {
    const getItem = vi.fn().mockReturnValue('{"pos":"expression"}')
    vi.stubGlobal('localStorage', { getItem })
    try {
      expect(loadLastVocabConfig().pos).toEqual(['expression'])
      getItem.mockReturnValue('{')
      expect(loadLastVocabConfig().pos).toEqual(DEFAULT_VOCAB_CONFIG.pos)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('uses Vietnamese when present and English otherwise', () => {
    expect(wordGloss(word('a', 'nghĩa'), 'vi')).toBe('nghĩa')
    expect(wordGloss(word('a'), 'vi')).toBe('English a')
    expect(wordGloss(word('a', 'nghĩa'), 'en')).toBe('English a')
  })

  it('deduplicates Vietnamese options and retains original rows for language changes', () => {
    const words = [word('a', 'một'), word('b', 'một'), word('c', 'hai'), word('d')]
    const questions = generateLocalizedVocabSession({ ...DEFAULT_VOCAB_CONFIG, modes: ['choice'], length: 4 }, words, [], () => 0, 'vi')
    expect(questions).toHaveLength(4)
    for (const question of questions) {
      expect(words).toContain(question.word)
      const options = question.choiceWords!.map((w) => wordGloss(w, 'vi', true))
      expect(new Set(options).size).toBe(options.length)
      expect(question.word.gloss[0]).toContain('English')
    }
  })
})
