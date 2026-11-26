import type { ExamSectionCode, MondaiFormat } from '@/lib/tori/exam-types'

export interface SectionAttemptState {
  answers: Record<string, number>
  flagged: Record<string, true>
  submitted: boolean
  elapsedSeconds: number
  lastScore?: {
    correct: number
    total: number
    submittedAt: number
  }
}

export interface AttemptHistoryEntry {
  id?: string
  examId: string
  section: ExamSectionCode
  correct: number
  total: number
  byFormat: Record<string, { correct: number; total: number }>
  completedAt: number
}

export interface MistakeEntry {
  examId: string
  section: ExamSectionCode
  questionId: string
  format: MondaiFormat
  wrongCount: number
  correctStreak: number
  bookmarked?: boolean
  updatedAt: number
}


export interface ExamData {
  attempts: Record<string, SectionAttemptState>
  history: AttemptHistoryEntry[]
  mistakes: Record<string, MistakeEntry>
  completedTasks: Record<string, true>
  auditStatus: Record<string, 'known' | 'review'>
  criticalStatus: Record<string, 'known' | 'review'>
  showFurigana: boolean
  /** Per-field clocks retain deletions as well as updates during sync. */
  updates: Record<string, number>
}

export function emptyExams(): ExamData {
  return { attempts: {}, history: [], mistakes: {}, completedTasks: {}, auditStatus: {}, criticalStatus: {}, showFurigana: true, updates: {} }
}

export function examTimestamp(data: ExamData): number {
  return Object.values(data.updates).reduce((latest, time) => Math.max(latest, time + 1), Date.now())
}

export function clearExams(data: ExamData): ExamData {
  return { ...emptyExams(), updates: { reset: examTimestamp(data) } }
}

const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0
const section = (v: unknown) =>
  ['vocab', 'grammar', 'reading', 'listening'].includes(String(v))
const score = (v: unknown) =>
  record(v) && count(v.correct) && count(v.total) && v.correct <= v.total
const formats = [
  'kanji_reading',
  'kanji_writing',
  'context',
  'paraphrase',
  'usage',
  'grammar_form',
  'star_order',
  'cloze',
  'reading_short',
  'reading_medium',
  'info_retrieval',
  'task_comprehension',
  'point_comprehension',
  'utterance_expression',
  'quick_response',
]
/** Treat persisted browser data as untrusted; reject malformed snapshots before rendering. */
export function parseSavedState(raw: string | null): Partial<ExamData> {
  try {
    const v: unknown = JSON.parse(raw ?? 'null')
    if (!record(v)) return {}
    const out: Partial<ExamData> = {}
    if (
      record(v.attempts) &&
      Object.values(v.attempts).every(
        (a) =>
          record(a) &&
          record(a.answers) &&
          Object.values(a.answers).every(
            (n) => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= 3,
          ) &&
          record(a.flagged) &&
          Object.values(a.flagged).every((n) => n === true) &&
          typeof a.submitted === 'boolean' &&
          count(a.elapsedSeconds) &&
          (!a.lastScore ||
            (score(a.lastScore) &&
              record(a.lastScore) &&
              count(a.lastScore.submittedAt))),
      )
    )
      out.attempts = v.attempts as ExamData['attempts']
    if (
      Array.isArray(v.history) &&
      v.history.every(
        (h) =>
          record(h) &&
          (h.id === undefined || (typeof h.id === 'string' && h.id.length > 0)) &&
          typeof h.examId === 'string' &&
          section(h.section) &&
          score(h) &&
          count(h.completedAt) &&
          record(h.byFormat) &&
          Object.values(h.byFormat).every(score),
      )
    )
      out.history = v.history as ExamData['history']
    if (
      record(v.mistakes) &&
      Object.values(v.mistakes).every(
        (m) =>
          record(m) &&
          typeof m.examId === 'string' &&
          section(m.section) &&
          typeof m.questionId === 'string' &&
          formats.includes(String(m.format)) &&
          count(m.wrongCount) &&
          count(m.correctStreak) &&
          count(m.updatedAt) &&
          (m.bookmarked === undefined || typeof m.bookmarked === 'boolean'),
      )
    )
      out.mistakes = v.mistakes as ExamData['mistakes']
    if (
      record(v.completedTasks) &&
      Object.values(v.completedTasks).every((x) => x === true)
    )
      out.completedTasks = v.completedTasks as ExamData['completedTasks']
    for (const key of ['auditStatus', 'criticalStatus'] as const) {
      if (
        record(v[key]) &&
        Object.values(v[key]).every((x) => x === 'known' || x === 'review')
      )
        out[key] = v[key] as ExamData[typeof key]
    }
    if (typeof v.showFurigana === 'boolean') out.showFurigana = v.showFurigana
    if (record(v.updates) && Object.values(v.updates).every(count))
      out.updates = v.updates as Record<string, number>
    return out
  } catch {
    return {}
  }
}

