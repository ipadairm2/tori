import { describe, expect, it } from 'vitest'
import { searchPages } from './pages'

describe('palette pages', () => {
  it('matches chapter numbers, English labels, Japanese labels and fullwidth input', () => {
    for (const query of ['3', 'chapter 3', '第3課', '３']) expect(searchPages(query)[0].chapter).toBe(3)
    expect(searchPages('chapter')).toHaveLength(33)
    expect(searchPages('課')).toHaveLength(33)
    expect(searchPages('34')).toEqual([])
  })
  it('links reading, exams and reference without content fetches', () => {
    expect(searchPages('reading')[0].to).toBe('/reading')
    expect(searchPages('exams')[0].to).toBe('/exams')
    expect(searchPages('reference')[0].to).toBe('/reference')
  })
})
