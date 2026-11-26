import { useSyncExternalStore } from 'react'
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

export function attemptKey(examId: string, section: ExamSectionCode): string {
  return `${examId}:${section}`
}

export function mistakeKey(
  examId: string,
  section: ExamSectionCode,
  questionId: string,
): string {
  return `${examId}:${section}:${questionId}`
}

const EMPTY_ATTEMPT: SectionAttemptState = {
  answers: {},
  flagged: {},
  submitted: false,
  elapsedSeconds: 0,
}

interface ExamStoreState {
  attempts: Record<string, SectionAttemptState>
  history: AttemptHistoryEntry[]
  mistakes: Record<string, MistakeEntry>
  completedTasks: Record<string, true>
  auditStatus: Record<string, 'known' | 'review'>
  criticalStatus: Record<string, 'known' | 'review'>
  showFurigana: boolean

  setAnswer: (
    examId: string,
    section: ExamSectionCode,
    questionId: string,
    choiceIndex: number,
  ) => void
  toggleFlag: (
    examId: string,
    section: ExamSectionCode,
    questionId: string,
  ) => void
  setElapsedSeconds: (
    examId: string,
    section: ExamSectionCode,
    seconds: number,
  ) => void
  submitSection: (
    examId: string,
    section: ExamSectionCode,
    result: {
      correct: number
      total: number
      byFormat: Record<string, { correct: number; total: number }>
      wrongQuestions: Array<{ questionId: string; format: MondaiFormat }>
      correctQuestionIds: string[]
    },
  ) => void
  resetSectionAttempt: (examId: string, section: ExamSectionCode) => void
  markMistakeResult: (key: string, isCorrect: boolean) => void
  toggleBookmark: (
    examId: string,
    section: ExamSectionCode,
    questionId: string,
    format: MondaiFormat,
  ) => void
  clearMistake: (key: string) => void
  toggleTask: (taskId: string) => void
  setAuditStatus: (itemId: string, status: 'known' | 'review' | null) => void
  setCriticalStatus: (itemId: string, status: 'known' | 'review' | null) => void
  setShowFurigana: (show: boolean) => void
  reset: () => void
}

const KEY = 'nihongo-mono:tori-exams:state'
const listeners = new Set<() => void>()
const get = () => state
function set(patch: Partial<ExamStoreState>) {
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* Keep progress in memory if storage is unavailable. */
  }
  listeners.forEach((l) => l())
}
const defaults: ExamStoreState = {
  attempts: {},
  history: [],
  mistakes: {},
  completedTasks: {},
  auditStatus: {},
  criticalStatus: {},
  showFurigana: true,

  setAnswer: (examId, section, questionId, choiceIndex) => {
    if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3)
      return
    const key = attemptKey(examId, section)
    const prev = get().attempts[key] ?? EMPTY_ATTEMPT
    if (prev.submitted) return
    set({
      attempts: {
        ...get().attempts,
        [key]: {
          ...prev,
          answers: { ...prev.answers, [questionId]: choiceIndex },
        },
      },
    })
  },

  toggleFlag: (examId, section, questionId) => {
    const key = attemptKey(examId, section)
    const prev = get().attempts[key] ?? EMPTY_ATTEMPT
    const nextFlagged = { ...prev.flagged }
    if (nextFlagged[questionId]) delete nextFlagged[questionId]
    else nextFlagged[questionId] = true
    set({
      attempts: {
        ...get().attempts,
        [key]: { ...prev, flagged: nextFlagged },
      },
    })
  },

  setElapsedSeconds: (examId, section, seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return
    const key = attemptKey(examId, section)
    const prev = get().attempts[key] ?? EMPTY_ATTEMPT
    set({
      attempts: {
        ...get().attempts,
        [key]: { ...prev, elapsedSeconds: seconds },
      },
    })
  },

  submitSection: (examId, section, result) => {
    const now = Date.now()
    const key = attemptKey(examId, section)
    const prev = get().attempts[key] ?? EMPTY_ATTEMPT
    if (prev.submitted) return
    const nextMistakes = { ...get().mistakes }

    for (const w of result.wrongQuestions) {
      const mk = mistakeKey(examId, section, w.questionId)
      const existing = nextMistakes[mk]
      nextMistakes[mk] = {
        examId,
        section,
        questionId: w.questionId,
        format: w.format,
        wrongCount: (existing?.wrongCount ?? 0) + 1,
        correctStreak: 0,
        bookmarked: existing?.bookmarked,
        updatedAt: now,
      }
    }

    for (const qid of result.correctQuestionIds) {
      const mk = mistakeKey(examId, section, qid)
      const existing = nextMistakes[mk]
      if (existing) {
        const nextStreak = existing.correctStreak + 1
        if (nextStreak >= 2 && !existing.bookmarked) {
          delete nextMistakes[mk]
        } else {
          nextMistakes[mk] = {
            ...existing,
            correctStreak: nextStreak,
            updatedAt: now,
          }
        }
      }
    }

    set({
      attempts: {
        ...get().attempts,
        [key]: {
          ...prev,
          submitted: true,
          lastScore: {
            correct: result.correct,
            total: result.total,
            submittedAt: now,
          },
        },
      },
      history: [
        ...get().history.slice(-49),
        {
          examId,
          section,
          correct: result.correct,
          total: result.total,
          byFormat: result.byFormat,
          completedAt: now,
        },
      ],
      mistakes: nextMistakes,
    })
  },

  resetSectionAttempt: (examId, section) => {
    const key = attemptKey(examId, section)
    const next = { ...get().attempts }
    delete next[key]
    set({ attempts: next })
  },

  markMistakeResult: (key, isCorrect) => {
    const existing = get().mistakes[key]
    if (!existing) return
    const next = { ...get().mistakes }
    const now = Date.now()
    if (isCorrect) {
      const streak = existing.correctStreak + 1
      if (streak >= 2 && !existing.bookmarked) {
        delete next[key]
      } else {
        next[key] = { ...existing, correctStreak: streak, updatedAt: now }
      }
    } else {
      next[key] = {
        ...existing,
        wrongCount: existing.wrongCount + 1,
        correctStreak: 0,
        updatedAt: now,
      }
    }
    set({ mistakes: next })
  },

  toggleBookmark: (examId, section, questionId, format) => {
    const mk = mistakeKey(examId, section, questionId)
    const next = { ...get().mistakes }
    const existing = next[mk]
    const now = Date.now()
    if (!existing) {
      next[mk] = {
        examId,
        section,
        questionId,
        format,
        wrongCount: 0,
        correctStreak: 0,
        bookmarked: true,
        updatedAt: now,
      }
    } else if (existing.bookmarked && existing.wrongCount === 0) {
      delete next[mk]
    } else {
      next[mk] = {
        ...existing,
        bookmarked: !existing.bookmarked,
        updatedAt: now,
      }
    }
    set({ mistakes: next })
  },

  clearMistake: (key) => {
    const next = { ...get().mistakes }
    delete next[key]
    set({ mistakes: next })
  },

  toggleTask: (taskId) => {
    const next = { ...get().completedTasks }
    if (next[taskId]) delete next[taskId]
    else next[taskId] = true
    set({ completedTasks: next })
  },

  setAuditStatus: (itemId, status) => {
    const next = { ...(get().auditStatus ?? {}) }
    if (status === null) delete next[itemId]
    else next[itemId] = status
    set({ auditStatus: next })
  },

  setCriticalStatus: (itemId, status) => {
    const next = { ...(get().criticalStatus ?? {}) }
    if (status === null) delete next[itemId]
    else next[itemId] = status
    set({ criticalStatus: next })
  },

  setShowFurigana: (show) => set({ showFurigana: show }),

  reset: () =>
    set({
      attempts: {},
      history: [],
      mistakes: {},
      completedTasks: {},
      auditStatus: {},
      criticalStatus: {},
      showFurigana: true,
    }),
}
type SavedState = Pick<
  ExamStoreState,
  | 'attempts'
  | 'history'
  | 'mistakes'
  | 'completedTasks'
  | 'auditStatus'
  | 'criticalStatus'
  | 'showFurigana'
>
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
export function parseSavedState(raw: string | null): Partial<SavedState> {
  try {
    const v: unknown = JSON.parse(raw ?? 'null')
    if (!record(v)) return {}
    const out: Partial<SavedState> = {}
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
      out.attempts = v.attempts as SavedState['attempts']
    if (
      Array.isArray(v.history) &&
      v.history.every(
        (h) =>
          record(h) &&
          typeof h.examId === 'string' &&
          section(h.section) &&
          score(h) &&
          count(h.completedAt) &&
          record(h.byFormat) &&
          Object.values(h.byFormat).every(score),
      )
    )
      out.history = v.history.slice(-50) as SavedState['history']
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
      out.mistakes = v.mistakes as SavedState['mistakes']
    if (
      record(v.completedTasks) &&
      Object.values(v.completedTasks).every((x) => x === true)
    )
      out.completedTasks = v.completedTasks as SavedState['completedTasks']
    for (const key of ['auditStatus', 'criticalStatus'] as const) {
      if (
        record(v[key]) &&
        Object.values(v[key]).every((x) => x === 'known' || x === 'review')
      )
        out[key] = v[key] as SavedState[typeof key]
    }
    if (typeof v.showFurigana === 'boolean') out.showFurigana = v.showFurigana
    return out
  } catch {
    return {}
  }
}
function readSaved() {
  try {
    return parseSavedState(localStorage.getItem(KEY))
  } catch {
    return {}
  }
}
let state: ExamStoreState = { ...defaults, ...readSaved() }
function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return
    state = { ...defaults, ...readSaved() }
    listeners.forEach((l) => l())
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}
export function useExamStore<T>(selector: (s: ExamStoreState) => T): T {
  return selector(useSyncExternalStore(subscribe, get, () => defaults))
}
useExamStore.getState = get
