/**
 * Runtime shapes of public/data/tori/* (written by scripts/pack-tori.ts).
 * Record shapes come verbatim from the Kotodori app (kotodori-types.ts,
 * exam-types.ts); this file only adds the shard envelopes.
 */
import type { GrammarCategory, GrammarPoint, KanjiGroup, VocabEntry } from './kotodori-types'

export type * from './kotodori-types'
export type * from './exam-types'

export type CourseLevel = 'N5' | 'N4'
export type Bilingual = { en: string; vi: string }

/* --- reading (from content/kotodori/data/reading-*.ts, sentence-breakdowns.ts) --- */
export interface SentenceWord { text: string; kana: string; meaning: Bilingual }
export interface SentenceChunk {
  text: string
  label: Bilingual
  detail: Bilingual
  grammarIds?: string[]
  words?: SentenceWord[]
}
export interface SentenceBreakdownData {
  sentence: string
  translation: Bilingual
  together: Bilingual
  chunks: SentenceChunk[]
}
export interface ReadingSentence { jp: string; translation: Bilingual; grammarIds: string[] }
export type ReadingParagraph = ReadingSentence[]
export interface ReadingContext { type: Bilingual; situation: Bilingual; focus: Bilingual }
export interface ReadingGuide {
  chapter: number
  /** textbook exercise 1–3 */
  exercise: number
  pages: number[]
  title: Bilingual
  sentences: SentenceBreakdownData[]
  answer: number | null
  explanation: Bilingual
  question?: { jp: string; options: string[] }
}
export interface PracticeQuestion { jp: string; options: string[]; answer: number; explanation: Bilingual }
export interface PracticeReading {
  chapter: number
  /** practice → exercise 4, review → exercise 5 */
  kind: 'practice' | 'review'
  title: Bilingual
  context: ReadingContext
  paragraphs: ReadingParagraph[]
  questions: PracticeQuestion[]
}

/** public/data/tori/ch-NN.json.gz */
export interface ChapterShard {
  chapter: number
  level: CourseLevel
  vocab: VocabEntry[]
  grammar: GrammarPoint[]
  kanji: KanjiGroup[]
  reading: {
    /** textbook page range, N4 chapters only */
    pages: [number, number] | null
    /** keyed "16-1".."16-3" = exercise 1–3 of chapter 16 */
    passages: Record<string, ReadingParagraph[]>
    contexts: Record<string, ReadingContext>
    guides: ReadingGuide[]
    practice: PracticeReading[]
    breakdowns: SentenceBreakdownData[]
  }
}

export interface ChapterMeta {
  chapter: number
  level: CourseLevel
  counts: { vocab: number; grammar: number; kanji: number; reading: number }
  preview: string[]
}

/** public/data/tori/index.json.gz */
export interface CourseIndex {
  chapters: ChapterMeta[]
  grammarCategories: Record<CourseLevel, { categories: GrammarCategory[]; tips?: unknown }>
  extraVocabCounts: Record<CourseLevel, number>
}

/** Reading-text furigana (ref/reading-furigana): sentence → segments; [kanji, reading] or plain text. */
export type FuriganaSegments = (string | [string, string])[]
