import { describe, expect, it } from 'vitest'
import { splitGrammarRefs } from './grammar-index'

describe('splitGrammarRefs', () => {
  it('returns empty array for empty string and plain text when no ids appear', () => {
    expect(splitGrammarRefs('')).toEqual([])
    expect(splitGrammarRefs('No grammar references here.')).toEqual([
      { kind: 'text', value: 'No grammar references here.' },
    ])
  })

  it('splits a single parenthesized grammar id', () => {
    expect(
      splitGrammarRefs(
        'Adding か after です turns the statement into a yes/no question (see g_002).',
      ),
    ).toEqual([
      {
        kind: 'text',
        value: 'Adding か after です turns the statement into a yes/no question (see ',
      },
      { kind: 'id', id: 'g_002' },
      { kind: 'text', value: ').' },
    ])
  })

  it('splits multiple ids and slash-separated pairs', () => {
    expect(
      splitGrammarRefs('cùng cấu trúc như g_229/g_230 và khác g_238.'),
    ).toEqual([
      { kind: 'text', value: 'cùng cấu trúc như ' },
      { kind: 'id', id: 'g_229' },
      { kind: 'text', value: '/' },
      { kind: 'id', id: 'g_230' },
      { kind: 'text', value: ' và khác ' },
      { kind: 'id', id: 'g_238' },
      { kind: 'text', value: '.' },
    ])
  })

  it('handles sub-indexed ids, shorthand slash lists, and ranges', () => {
    expect(splitGrammarRefs('xem g_043_1_2 và g_030_1/030_2.')).toEqual([
      { kind: 'text', value: 'xem ' },
      { kind: 'id', id: 'g_043_1_2' },
      { kind: 'text', value: ' và ' },
      { kind: 'id', id: 'g_030_1' },
      { kind: 'text', value: '/' },
      { kind: 'id', id: 'g_030_2' },
      { kind: 'text', value: '.' },
    ])

    expect(splitGrammarRefs('(g_151/152/153)')).toEqual([
      { kind: 'text', value: '(' },
      { kind: 'id', id: 'g_151' },
      { kind: 'text', value: '/' },
      { kind: 'id', id: 'g_152' },
      { kind: 'text', value: '/' },
      { kind: 'id', id: 'g_153' },
      { kind: 'text', value: ')' },
    ])

    expect(splitGrammarRefs('covered in g_008_1-3 and g_165-167')).toEqual([
      { kind: 'text', value: 'covered in ' },
      { kind: 'id', id: 'g_008_1' },
      { kind: 'text', value: '-' },
      { kind: 'id', id: 'g_008_3' },
      { kind: 'text', value: ' and ' },
      { kind: 'id', id: 'g_165' },
      { kind: 'text', value: '-' },
      { kind: 'id', id: 'g_167' },
    ])
  })

  it('handles Vietnamese and Japanese text adjacent to grammar ids', () => {
    expect(
      splitGrammarRefs('ở g_004, 日本語g_011_5です'),
    ).toEqual([
      { kind: 'text', value: 'ở ' },
      { kind: 'id', id: 'g_004' },
      { kind: 'text', value: ', 日本語' },
      { kind: 'id', id: 'g_011_5' },
      { kind: 'text', value: 'です' },
    ])
  })

  it('does not falsely match prefixed or suffixed tokens', () => {
    expect(
      splitGrammarRefs('ignore cg-g_136, bag_001, g_136_ex1, and g_136a'),
    ).toEqual([
      {
        kind: 'text',
        value: 'ignore cg-g_136, bag_001, g_136_ex1, and g_136a',
      },
    ])
  })
})
