import { expect, it } from 'vitest'
import { activeIndex } from './cue-index'

it('finds the latest start across gaps, equal starts, and backward seeks', () => {
  const cues = [1, 3, 3, 6].map(start => ({ start, end: start + 1, text: '' }))
  expect(activeIndex([], 0)).toBe(-1)
  expect(activeIndex(cues, 0, 3)).toBe(-1)
  expect(activeIndex(cues, 2.5, -1)).toBe(0)
  expect(activeIndex(cues, 3, 0)).toBe(2)
  expect(activeIndex(cues, 6, 2)).toBe(3)
  expect(activeIndex(cues, 99, 3)).toBe(3)
  expect(activeIndex(cues, 1, 3)).toBe(0)
})
