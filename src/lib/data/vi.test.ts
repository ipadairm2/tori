import { describe, expect, it } from 'vitest'
import { foldVi, meaningScore } from './search'
import type { WordBase } from './types'
import { applyViWords } from './vi'

describe('Vietnamese meaning search', () => {
  const vi = (gloss: string, q: string) => meaningScore([gloss], q, 'vi')

  it('ranks a whole listed meaning above one found inside', () => {
    expect(vi('ăn, xơi', 'ăn')).toBe(1)
    expect(vi('ăn cắp, ăn trộm', 'ăn')).toBe(3)
  })
  it('ignores tone marks only when the query has none', () => {
    expect(vi('nghiên cứu', 'nghien cuu')).toBe(1.5)
    expect(vi('đỗ (xe)', 'do')).toBe(1.5)
    expect(vi('cái bàn', 'bán')).toBe(-1)
  })
  it('ranks the untoned word first and does not count a note as a meaning', () => {
    expect(vi('mua, sắm', 'mua')).toBe(1)
    expect(vi('mưa', 'mua')).toBe(1.5)
    expect(vi('đến (mùa)', 'mua')).toBe(3)
  })
  it('matches from a syllable start, not mid-syllable', () => {
    expect(vi('cái bàn', 'an')).toBe(-1)
    expect(vi('nghiên cứu', 'nghi')).toBe(3)
  })
  it('never strips kana voicing marks', () => {
    expect(foldVi('がぎぐ Đỗ')).toBe('がぎぐ do')
  })
  it('keeps the English rules in English mode', () => {
    expect(meaningScore(['to eat'], 'eat', 'en')).toBe(1)
    expect(meaningScore(['weather'], 'eat', 'en')).toBe(3)
  })
})

describe('applyViWords', () => {
  const word = (extra: Partial<WordBase> = {}): WordBase => {
    const examples = [{ ja: '水を飲む。', en: 'Drink water.' }]
    return {
      id: '1',
      kanji: '飲む',
      kana: 'のむ',
      romaji: 'nomu',
      furigana: [],
      gloss: ['to drink'],
      jlpt: 5,
      common: true,
      examples,
      senses: [
        { gloss: ['to drink', 'to gulp'], examples },
        { gloss: ['to take (medicine)'], examples: [] },
      ],
      kanjiChars: ['飲'],
      ...extra,
    }
  }
  const overlay = { words: { '1': ['uống', 'uống (thuốc)'] }, examples: { '水を飲む。': 'Uống nước.' } }

  it('replaces meanings and keeps the English per sense', () => {
    const [w] = applyViWords([word()], overlay, 'vi')
    expect(w.gloss).toEqual(['uống'])
    expect(w.senses[0]).toMatchObject({ gloss: ['uống'], glossEn: ['to drink', 'to gulp'] })
    expect(w.examples[0].vi).toBe('Uống nước.')
  })
  it('puts a teacher-written meaning first', () => {
    expect(applyViWords([word({ vi: 'uống, hớp' })], overlay, 'vi')[0].gloss).toEqual(['uống, hớp'])
  })
  it("drops the noun's course meaning from its する verb", () => {
    const verb = { ...word({ vi: 'bài văn', kana: 'さくぶんする' }), class: 'vs' }
    const [w] = applyViWords([verb], overlay, 'vi')
    expect(w.vi).toBeUndefined()
    expect(w.gloss).toEqual(['uống'])
  })
  it('leaves English alone in English mode, and when the senses no longer line up', () => {
    expect(applyViWords([word()], overlay, 'en')[0].gloss).toEqual(['to drink'])
    const stale = { words: { '1': ['uống'] }, examples: {} }
    expect(applyViWords([word()], stale, 'vi')[0].senses[0].gloss).toEqual(['to drink', 'to gulp'])
  })
})
