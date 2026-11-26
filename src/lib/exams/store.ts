import { useSyncExternalStore } from 'react'
import type { ExamSectionCode, MondaiFormat } from '@/lib/tori/exam-types'

import { clearExams, emptyExams, examTimestamp, type ExamData, type SectionAttemptState } from './data'
export { parseSavedState } from './data'
export type { SectionAttemptState, AttemptHistoryEntry, MistakeEntry } from './data'
import { loadProgress, saveProgress, PROGRESS_CHANGE_EVENT, STORAGE_KEY } from '@/lib/progress/store'
import { requestAutoSync } from '@/lib/sync/bootstrap'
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

interface ExamStoreState extends ExamData {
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

const listeners = new Set<() => void>()
function storedProgress() {
  try { return localStorage.getItem(STORAGE_KEY) } catch { return undefined }
}
const get = () => {
  const raw = storedProgress()
  if (raw !== snapshot) {
    snapshot = raw
    data = loadProgress().exams
    state = { ...defaults, ...data }
  }
  return state
}
function set(patch: Partial<ExamData>) {
  const progress = loadProgress()
  get()
  const previous = data
  const updates = { ...previous.updates, ...patch.updates }
  const now = examTimestamp(previous)
  for (const group of ['attempts', 'mistakes', 'completedTasks', 'auditStatus', 'criticalStatus'] as const) {
    if (!patch[group]) continue
    for (const id of new Set([...Object.keys(previous[group]), ...Object.keys(patch[group])])) {
      if (JSON.stringify(previous[group][id]) !== JSON.stringify(patch[group][id]))
        updates[group + ':' + id] = now
    }
  }
  if (patch.showFurigana !== undefined) updates.showFurigana = now
  const exams = { ...previous, ...patch, updates }
  data = exams
  state = { ...defaults, ...exams }
  try { saveProgress({ ...progress, exams }); snapshot = storedProgress() } catch { /* Keep progress in memory if storage is unavailable. */ }
  listeners.forEach((l) => l())
  requestAutoSync()
}
const defaults: ExamStoreState = {
  ...emptyExams(),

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
    const key = attemptKey(examId, section)
    const prev = get().attempts[key] ?? EMPTY_ATTEMPT
    if (prev.submitted) return
    const now = examTimestamp(data)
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
        ...get().history,
        {
          id: crypto.randomUUID(),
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

  reset: () => {
    get()
    set(clearExams(data))
  },
}
let data = loadProgress().exams
let snapshot = storedProgress()
let state: ExamStoreState = { ...defaults, ...data }
function subscribe(listener: () => void) {
  listeners.add(listener)
  const refresh = () => { get(); listener() }
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) refresh()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(PROGRESS_CHANGE_EVENT, refresh)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(PROGRESS_CHANGE_EVENT, refresh)
  }
}
export function useExamStore<T>(selector: (s: ExamStoreState) => T): T {
  return selector(useSyncExternalStore(subscribe, get, () => defaults))
}
useExamStore.getState = get
