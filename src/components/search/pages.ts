import { foldVi, normalizeQuery } from '@/lib/data/search'
import { L } from '@/lib/lang'

export type PageHit = {
  kind: 'page'
  title: string
  chapter?: number
  to: '/reading' | '/shadow' | '/exams' | '/reference' | '/course/$chapter'
  score: number
}

export function searchPages(query: string): PageHit[] {
  const q = normalizeQuery(query).toLowerCase().trim()
  if (!q) return []
  const pages: PageHit[] = [
    { kind: 'page', title: L('Reading', 'Đọc hiểu'), to: '/reading', score: 0 },
    { kind: 'page', title: L('Exams', 'Đề thi'), to: '/exams', score: 0 },
    { kind: 'page', title: L('Shadowing', 'Luyện nói đuổi'), to: '/shadow', score: 0 },
    { kind: 'page', title: L('Reference', 'Tra cứu'), to: '/reference', score: 0 },
  ]
  const chapter = /^(?:chapter\s*|bài\s*|bai\s*|第\s*)?(\d{1,2})\s*課?$/.exec(q)
  const chapters = ['chapter', 'chapters', '課', 'course', 'bài', 'giáo trình', 'giao trinh'].includes(q)
    ? Array.from({ length: 33 }, (_, i) => i + 1)
    : chapter && Number(chapter[1]) >= 1 && Number(chapter[1]) <= 33 ? [Number(chapter[1])] : []
  return [
    ...chapters.map((n): PageHit => ({
      kind: 'page',
      title: L(`第${n}課 · Chapter ${n}`, `第${n}課 · Bài ${n}`),
      chapter: n,
      to: '/course/$chapter',
      score: 0,
    })),
    // the English route name still works in Vietnamese mode
    ...pages.filter((page) => foldVi(page.title).includes(foldVi(q)) || page.to.slice(1).includes(q)),
  ]
}
