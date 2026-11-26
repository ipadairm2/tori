import { describe, expect, it } from 'vitest'
import { daysToExam } from './exam'

describe('daysToExam', () => {
  it('counts local calendar days, whatever the time of day', () => {
    expect(daysToExam(new Date(2026, 10, 26, 23, 59))).toBe(10)
    expect(daysToExam(new Date(2026, 11, 6, 0, 1))).toBe(0)
  })
  it('stops once the exam has passed', () => {
    expect(daysToExam(new Date(2026, 11, 7))).toBeNull()
  })
})
