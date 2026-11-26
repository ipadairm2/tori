import { normalizeQuery } from '@/lib/data/search'

export type PageHit = {
  kind: 'page'
  title: string
  chapter?: number
  to: '/reading' | '/exams' | '/reference' | '/course/$chapter'
  score: number
}

export function searchPages(query: string): PageHit[] {
  const q = normalizeQuery(query).toLowerCase().trim()
  if (!q) return []
  const pages: PageHit[] = [
    { kind: 'page', title: 'Reading', to: '/reading', score: 0 },
    { kind: 'page', title: 'Exams', to: '/exams', score: 0 },
    { kind: 'page', title: 'Reference', to: '/reference', score: 0 },
  ]
  const chapter = /^(?:chapter\s*|第\s*)?(\d{1,2})\s*課?$/.exec(q)
  const chapters = q === 'chapter' || q === 'chapters' || q === '課' || q === 'course'
    ? Array.from({ length: 33 }, (_, i) => i + 1)
    : chapter && Number(chapter[1]) >= 1 && Number(chapter[1]) <= 33 ? [Number(chapter[1])] : []
  return [
    ...chapters.map((n): PageHit => ({ kind: 'page', title: `第${n}課 · Chapter ${n}`, chapter: n, to: '/course/$chapter', score: 0 })),
    ...pages.filter((page) => page.title.toLowerCase().includes(q)),
  ]
}
