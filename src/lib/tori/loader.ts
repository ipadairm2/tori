/**
 * On-demand loaders for the Kotodori course data (public/data/tori, packed by
 * scripts/pack-tori.ts). One fetch per file, promise-cached for the session;
 * a failed fetch is evicted so the next call retries.
 */
import { fetchJsonGz } from '@/lib/data/fetch-gz'
import type { ChapterShard, CourseIndex, CourseLevel, ExamManifestItem, ExamPaper, VocabEntry } from './types'

const cache = new Map<string, Promise<unknown>>()

/** Any file under data/tori/, e.g. toriJson('ref/counters.json.gz'). */
export function toriJson<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined
  if (!p) {
    p = fetchJsonGz<T>(`tori/${path}`)
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return p
}

export const CHAPTER_COUNT = 33
export const chapterLevel = (ch: number): CourseLevel => (ch <= 14 ? 'N5' : 'N4')
export const isChapter = (ch: number) => Number.isInteger(ch) && ch >= 1 && ch <= CHAPTER_COUNT

export const loadCourseIndex = () => toriJson<CourseIndex>('index.json.gz')
export const loadChapter = (ch: number) => toriJson<ChapterShard>(`ch-${String(ch).padStart(2, '0')}.json.gz`)
export const loadExtraVocab = (lv: CourseLevel) => toriJson<VocabEntry[]>(`vocab-extra-${lv.toLowerCase()}.json.gz`)

export const loadExamManifest = () => toriJson<ExamManifestItem[]>('exams/manifest.json.gz')
export const loadExamPaper = (id: string) => toriJson<ExamPaper>(`exams/${id}.json.gz`)
