import { describe, expect, it } from 'vitest'
import { formatGrammarPattern, splitGrammarRefs } from './grammar-index'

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

describe('formatGrammarPattern', () => {
  it('leaves patterns untouched in Vietnamese mode', () => {
    expect(formatGrammarPattern('Thể thường（Aな／Nな）＋ので', 'vi')).toBe(
      'Thể thường（Aな／Nな）＋ので',
    )
    expect(formatGrammarPattern('Vてしまう＝Vちゃう（Tiếc nuối）', 'vi')).toBe(
      'Vてしまう＝Vちゃう（Tiếc nuối）',
    )
  })

  it('translates structural Vietnamese labels in English mode', () => {
    expect(formatGrammarPattern('Thể thường（Aな／Nな）＋ので', 'en')).toBe(
      'Plain（Aな／Nな）＋ので',
    )
    expect(formatGrammarPattern('Thể từ điển (Vる)', 'en')).toBe('V-dict (Vる)')
    expect(formatGrammarPattern('Thể た (Vた)', 'en')).toBe('V-ta (Vた)')
    expect(formatGrammarPattern('Thể て (Vて)', 'en')).toBe('V-te (Vて)')
    expect(formatGrammarPattern('Thể ない (Vない)', 'en')).toBe('V-nai (Vない)')
    expect(formatGrammarPattern('Vよう (thể ý chí)', 'en')).toBe('Vよう (Volitional)')
    expect(formatGrammarPattern('Thể thường của N/A (だ thay です)', 'en')).toBe(
      'Plain form of N/A (だ instead of です)',
    )
    expect(formatGrammarPattern('Aい（bỏ い）／Aな + そう', 'en')).toBe(
      'Aい（drop い）／Aな + そう',
    )
    expect(formatGrammarPattern('Aは／がBを V（tự動詞）させる', 'en')).toBe(
      'Aは／がBを V（自動詞）させる',
    )
    expect(formatGrammarPattern('Plain form + Danh từ', 'en')).toBe('Plain form + N')
    expect(formatGrammarPattern('Động từ + やすい', 'en')).toBe('V + やすい')
  })

  it('strips Vietnamese-only parentheticals in English mode while keeping Japanese/English parens', () => {
    expect(formatGrammarPattern('Vてしまう＝Vちゃう（Tiếc nuối）', 'en')).toBe(
      'Vてしまう＝Vちゃう',
    )
    expect(formatGrammarPattern('使役形（THỂ SAI KHIẾN）', 'en')).toBe('使役形')
    expect(formatGrammarPattern('Aは／がBを／に Vさせる（Cho phép）', 'en')).toBe(
      'Aは／がBを／に Vさせる',
    )
    expect(formatGrammarPattern('Thể thường／Nの／Aな＋場合（は）', 'en')).toBe(
      'Plain／Nの／Aな＋場合（は）',
    )
  })

  it('preserves inline ruby markup in patternRuby', () => {
    expect(
      formatGrammarPattern('N(địa điểm)へ/に<ruby>行<rp>(</rp><rt>い</rt><rp>)</rp></ruby>きます', 'en'),
    ).toBe('N(place)へ/に<ruby>行<rp>(</rp><rt>い</rt><rp>)</rp></ruby>きます')
  })

  it('cleans every Vietnamese-bearing Kotodori pattern category without leaving diacritics', () => {
    const samples = [
      'Thể thường của N/A (だ thay です)',
      '(N1は) từ nghi vấn/N2/A?',
      'N1(sự vật)は N2(địa điểm)です/にあります',
      'N1(người/vật)は N2(địa điểm)にいます',
      'Số lượng từ + います/あります',
      'どこ/だれ/何+も+V(phủ định)',
      'Nを(số lượng)ください/お願いします',
      '(thời gian)に+tần suất/số lượng+V',
      'Động từ khả năng (可能形)',
      'N(phương tiện)でV',
      'Số tiền/thời gian+くらいです/で+V(khả năng)',
      'Từ nghi vấn + V thể ば、～か',
      '[V/Aい (thể thường) hoặc thân Aな/N] + なら',
      'N/số từ+しか~Vません/Vない',
      'N(chủ đề)は~',
      'Vます（bỏ ます）+ そう',
      'Vてしまう＝Vちゃう（Hoàn thành）',
      '使役受身形（THỂ BỊ ĐỘNG SAI KHIẾN）',
      'Từ để hỏi＋か',
      'Vても／N・Aな＋でも／Aい＋くても（Ngược giả định）',
      'Vても／N・Aな＋でも／Aい＋くても（Ngược hiện thực）',
      'V（Thể thường）／Nの＋とおり（に）／N＋どおり（に）',
      'Thể thường／Nの／Aな＋ため（に）',
      'Plain form + んです (nêu lý do)',
    ]
    for (const s of samples) {
      expect(formatGrammarPattern(s, 'en')).not.toMatch(/[À-ỹđĐ]/)
    }
  })
})
