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
  /** ref = the same word in the unified lexicon (mono word id) */
  vocab: (VocabEntry & { ref?: { id: string; kind: 'verbs' | 'vocab' } })[]
  /** slug = the matching mono grammar point, when one exists */
  grammar: (GrammarPoint & { slug?: string })[]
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
}

/** public/data/tori/lexicon.json.gz — Kotodori fields applied onto mono rows by the loader */
export interface ToriLexicon {
  words: Record<string, { vi?: string; ch?: number; minna?: number }>
  kanji: Record<string, { hv?: string; vi?: string; ch?: number }>
  /** mono grammar slug → the course grammar points that teach it */
  grammar: Record<string, { id: string; ch: number }[]>
}

/** public/data/tori/grammar-index.json.gz — compact lookup for resolving Kotodori g_xxx refs */
export interface GrammarIndexEntry {
  ch: number
  level: CourseLevel
  num: string
  pattern: string
  meaning: Bilingual
  slug?: string
}

export type GrammarIndex = Record<string, GrammarIndexEntry>

/** Reading-text furigana (ref/reading-furigana): sentence → segments; [kanji, reading] or plain text. */
export type FuriganaSegments = (string | [string, string])[]

export interface N4CramWordSample {
  id: string
  isVerb: boolean
  kanji: string
  kana: string
  furigana: { t: string; r?: string }[]
  en: string
  vi?: string
}

export interface N4CramKanjiItem {
  char: string
  hv: string
  en: string
  vi: string
  on: string[]
  kun: string[]
  strokes: number
  ch?: number
  words: N4CramWordSample[]
  sample?: { ja: string; f?: string; en: string; vi?: string }
}

export interface N4CramKatakanaItem {
  /** mono vocab id when the word exists in the dictionary */
  id?: string
  kata: string
  /** recognizable English or foreign source word (e.g. "Arbeit", "air conditioner", "concentric plug") */
  origin: string
  /** origin tag for non-English or Japanese-coined words: DE | NL | PT | FR | IT | Wasei | JP */
  lang?: string
  en: string
  vi: string
  ch?: number
}

/** public/data/tori/n4-cram.json.gz — all 166 JLPT N4 kanji + N4 Katakana loanwords with source words */
export interface N4CramData {
  kanji: N4CramKanjiItem[]
  katakana: N4CramKatakanaItem[]
}
