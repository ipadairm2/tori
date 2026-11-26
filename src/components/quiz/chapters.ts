export const COURSE_CHAPTERS = Array.from({ length: 33 }, (_, i) => i + 1)

export function parseChapters(raw: unknown): number[] {
  return [...new Set(String(raw ?? '').split(',').filter((n) => /^\d+$/.test(n)).map(Number))]
    .filter((n) => COURSE_CHAPTERS.includes(n))
}

