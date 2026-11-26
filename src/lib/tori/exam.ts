/** The JLPT sitting the countdown points at; same date as the critical-revision data. */
export const EXAM_DATE = '2026-12-06'

/** Whole calendar days left (0 on the day), or null once the exam has passed. */
export function daysToExam(now = new Date(), exam = EXAM_DATE): number | null {
  const [y, m, d] = exam.split('-').map(Number)
  const days = Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000,
  )
  return days >= 0 ? days : null
}
