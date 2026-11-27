import { emptyExams, parseSavedState, type ExamData } from '@/lib/exams/data'
import { mergeExams } from '@/lib/exams/merge'
import type { ConjugationForm } from '@/lib/conjugation'
import { L } from '@/lib/lang'
import { bumpStreak, todayLocal, type StreakData } from './streak'

/**
 * Which quiz pool(s) a stat came from. The same JMdict id can exist in both
 * the verbs and vocab datasets (勉強 / 勉強する), so this is what lets the
 * progress page pick the right dataset (and detail route) for display.
 */
export type WordKind = 'verb' | 'vocab' | 'both'

export interface VerbStat {
  seen: number
  correct: number
  wrong: number
  /** YYYY-MM-DD of the last quiz appearance */
  lastSeen: string
  /** absent on stats recorded before kinds were tracked */
  kind?: WordKind
  /** consecutive correct answers right now; a wrong answer resets it to 0 */
  run?: number
}

/** Per-conjugation-form tally (conjugation quiz answers only). */
export interface FormStat {
  seen: number
  correct: number
}

export interface SessionRecord {
  date: string
  total: number
  correct: number
  forms: ConjugationForm[]
  /** absent on records from before the vocabulary quiz existed → 'verb' */
  kind?: 'verb' | 'vocab'
}

export interface ProgressData {
  version: 1
  exams: ExamData
  verbs: Record<string, VerbStat>
  sessions: SessionRecord[]
  streak: StreakData
  /** per-conjugation-form accuracy; absent keys were never quizzed */
  forms: Partial<Record<ConjugationForm, FormStat>>
}

export const PROGRESS_CHANGE_EVENT = 'nihongo-mono:progress-external-change'
export const STORAGE_KEY = 'nihongo-mono:progress:v1'
export const SESSION_CAP = 100

export function emptyProgress(): ProgressData {
  return {
    version: 1,
    exams: emptyExams(),
    verbs: {},
    sessions: [],
    streak: { current: 0, best: 0, lastActiveDay: null },
    forms: {},
  }
}

/** Future schema bumps switch on `version` here. */
function migrate(raw: unknown): ProgressData {
  const data = raw as Partial<ProgressData> | null
  if (!data || typeof data !== 'object' || data.version !== 1) return emptyProgress()
  return {
    version: 1,
    exams: { ...emptyExams(), ...parseSavedState(JSON.stringify(data.exams)) },
    verbs: data.verbs ?? {},
    sessions: Array.isArray(data.sessions) ? data.sessions : [],
    streak: data.streak ?? { current: 0, best: 0, lastActiveDay: null },
    // additive field — files exported before it existed simply lack it
    forms: data.forms && typeof data.forms === 'object' ? data.forms : {},
  }
}

export function loadProgress(): ProgressData {
  let data = emptyProgress()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) data = migrate(JSON.parse(raw))
  } catch { /* The legacy exam data can still be recovered below. */ }
  try {
    const oldKey = 'nihongo-mono:tori-exams:state'
    const old = localStorage.getItem(oldKey)
    if (old !== null) {
      data.exams = mergeExams(data.exams, { ...emptyExams(), ...parseSavedState(old) })
      // Remove the legacy key only after the unified document is durable.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      localStorage.removeItem(oldKey)
    }
  } catch { /* Retry migration on next load if storage is unavailable. */ }
  return data
}

export function saveProgress(data: ProgressData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROGRESS_CHANGE_EVENT))
}

export interface SessionResultInput {
  /** JMdict sequence id — verbs and vocabulary share the stat pool */
  answers: {
    verbId: string
    correct: boolean
    /** the conjugation form asked (conjugation quiz only) */
    form?: ConjugationForm
    /** overrides the session kind — the vocab quiz mixes in dictionary-form verbs */
    kind?: 'verb' | 'vocab'
  }[]
  forms: ConjugationForm[]
  kind?: 'verb' | 'vocab'
}

function mergeKind(prev: WordKind | undefined, next: WordKind): WordKind {
  return prev && prev !== next ? 'both' : (prev ?? next)
}

/** Pure update — the context provider persists the returned object. */
export function applySession(data: ProgressData, input: SessionResultInput): ProgressData {
  const today = todayLocal()
  const verbs = { ...data.verbs }
  const forms = { ...data.forms }
  for (const a of input.answers) {
    const prev = verbs[a.verbId]
    verbs[a.verbId] = {
      seen: (prev?.seen ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (a.correct ? 1 : 0),
      wrong: (prev?.wrong ?? 0) + (a.correct ? 0 : 1),
      lastSeen: today,
      kind: mergeKind(prev?.kind, a.kind ?? input.kind ?? 'verb'),
      run: a.correct ? (prev?.run ?? 0) + 1 : 0,
    }
    if (a.form) {
      const f = forms[a.form] ?? { seen: 0, correct: 0 }
      forms[a.form] = { seen: f.seen + 1, correct: f.correct + (a.correct ? 1 : 0) }
    }
  }
  const record: SessionRecord = {
    date: today,
    total: input.answers.length,
    correct: input.answers.filter((a) => a.correct).length,
    forms: [...new Set(input.forms)],
    kind: input.kind ?? 'verb',
  }
  return {
    version: 1,
    exams: data.exams,
    verbs,
    sessions: [...data.sessions, record].slice(-SESSION_CAP),
    streak: bumpStreak(data.streak, today),
    forms,
  }
}

/**
 * Validates an imported file. Throws with a readable message on bad input.
 */
/** Kotodori's exam store as its localStorage holds it (key `tori-exams`): `{ state, version }`. */
export function isKotodoriBackup(raw: unknown): raw is { state: object } {
  return !!raw && typeof raw === 'object' && typeof (raw as { state?: unknown }).state === 'object'
}

export function parseImported(text: string): ProgressData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error(L('Not a JSON file.', 'Không phải tệp JSON.'))
  }
  if (isKotodoriBackup(raw)) {
    const exams = parseSavedState(JSON.stringify(raw.state))
    if (!exams.attempts || !exams.mistakes) {
      throw new Error(L('Not a Kotodori exam backup.', 'Không phải tệp sao lưu đề thi Kotodori.'))
    }
    return { ...emptyProgress(), exams: { ...emptyExams(), ...exams } }
  }
  if (!raw || typeof raw !== 'object' || (raw as ProgressData).version !== 1) {
    throw new Error(
      L('Not a Tori progress file (missing version: 1).', 'Không phải tệp tiến độ Tori (thiếu version: 1).'),
    )
  }
  const data = raw as ProgressData
  if (!data.verbs || typeof data.verbs !== 'object' || Array.isArray(data.verbs) || !Array.isArray(data.sessions)) {
    throw new Error(L('Progress file is malformed.', 'Tệp tiến độ bị sai định dạng.'))
  }
  if (data.exams !== undefined) {
    if (!data.exams || typeof data.exams !== 'object' || Array.isArray(data.exams))
      throw new Error(L('Exam progress is malformed.', 'Dữ liệu tiến độ đề thi bị sai định dạng.'))
    const parsed = parseSavedState(JSON.stringify(data.exams))
    for (const key of Object.keys(emptyExams()) as (keyof ExamData)[]) {
      if (key in data.exams && !(key in parsed)) {
        throw new Error(L('Exam progress is malformed.', 'Dữ liệu tiến độ đề thi bị sai định dạng.'))
      }
    }
  }
  return migrate(data)
}

/** Merge for importing on a second browser: counts add, better streak wins. */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const verbs = { ...a.verbs }
  for (const [id, stat] of Object.entries(b.verbs)) {
    const prev = verbs[id]
    const newer = prev && prev.lastSeen > stat.lastSeen ? prev : stat
    verbs[id] = prev
      ? {
          seen: prev.seen + stat.seen,
          correct: prev.correct + stat.correct,
          wrong: prev.wrong + stat.wrong,
          lastSeen: newer.lastSeen,
          kind: stat.kind ? mergeKind(prev.kind, stat.kind) : prev.kind,
          // a correct-answer run only makes sense on one timeline — keep the newer one
          run: newer.run,
        }
      : stat
  }
  const forms = { ...a.forms }
  for (const [form, stat] of Object.entries(b.forms) as [ConjugationForm, FormStat][]) {
    const prev = forms[form]
    forms[form] = prev
      ? { seen: prev.seen + stat.seen, correct: prev.correct + stat.correct }
      : stat
  }
  const sessions = [...a.sessions, ...b.sessions]
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(-SESSION_CAP)
  const streak =
    (b.streak.lastActiveDay ?? '') > (a.streak.lastActiveDay ?? '') ? b.streak : a.streak
  return {
    version: 1,
    exams: mergeExams(a.exams, b.exams),
    verbs,
    sessions,
    streak: { ...streak, best: Math.max(a.streak.best, b.streak.best) },
    forms,
  }
}
