import { describe, expect, it } from 'vitest'
import { alignFurigana, buildIndex, matchWord, surfaceVariants, type LexRow } from './tori-match'

const rows: LexRow[] = [
  { id: '1', kind: 'verbs', kanji: '動く', kana: 'うごく', level: 4 },
  { id: '2', kind: 'vocab', kanji: '方', kana: 'かた', level: 4 },
  { id: '3', kind: 'vocab', kanji: '方', kana: 'ほう', level: 5 },
  { id: '4', kind: 'vocab', kanji: 'ありがとう', kana: 'ありがとう', level: 5 },
  { id: '5', kind: 'vocab', kanji: 'インド', kana: 'インド', level: 0 },
  { id: '6', kind: 'vocab', kanji: '人', kana: 'じん', level: 0 },
]
const idx = buildIndex(rows)

describe('tori-match', () => {
  it('normalizes Kotodori notation', () => {
    expect(surfaceVariants('［どうも］ありがとう［ございます］。')).toEqual(['ありがとう', 'どうもありがとうございます'])
    expect(surfaceVariants('あの人（あの方）')).toEqual(['あの人'])
    expect(surfaceVariants('これ、それ、あれ')).toEqual([])
  })
  it('joins ます-form verbs to the dictionary form', () => {
    expect(matchWord(idx, '動きます', 'うごきます')?.id).toBe('1')
  })
  it('needs the reading to agree (no homograph mis-join)', () => {
    expect(matchWord(idx, '方', 'ほう')?.id).toBe('3')
    expect(matchWord(idx, '方', 'がた')).toBeNull()
  })
  it('aligns furigana to the kanji part only', () => {
    expect(alignFurigana('～から来ました。', '～からきました。')).toEqual([{ t: '～から' }, { t: '来', r: 'き' }, { t: 'ました。' }])
    expect(alignFurigana('新大阪', 'しんおおさか')).toEqual([{ t: '新大阪', r: 'しんおおさか' }])
    expect(alignFurigana('あのう', 'あのう')).toEqual([{ t: 'あのう' }])
  })
  it('reaches the Beyond tier and strips 〜 prefixes', () => {
    expect(matchWord(idx, 'インド', 'インド')?.id).toBe('5')
    expect(matchWord(idx, '～人', '～じん')?.id).toBe('6')
    expect(matchWord(idx, '［どうも］ありがとう［ございます］。', '［どうも］ありがとう［ございます］。')?.id).toBe('4')
  })
})
