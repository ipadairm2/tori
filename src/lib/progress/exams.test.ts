import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyExams } from '@/lib/exams/data'
import { useExamStore } from '@/lib/exams/store'
import { applySession, emptyProgress, loadProgress, mergeProgress, parseImported, saveProgress, STORAGE_KEY } from './store'

const legacyKey = 'nihongo-mono:tori-exams:state'
const backing = new Map<string, string>()

beforeEach(() => {
  backing.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => backing.set(key, value),
    removeItem: (key: string) => backing.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('unified exam progress', () => {
  it('imports old exports with an empty exam document', () => {
    expect(parseImported('{"version":1,"verbs":{},"sessions":[]}').exams).toEqual(emptyExams())
  })

  it('migrates the old key exactly once without losing existing progress', () => {
    const progress = applySession(emptyProgress(), { answers: [{ verbId: '123', correct: true }], forms: [] })
    progress.exams.criticalStatus.existing = 'known'
    backing.set(STORAGE_KEY, JSON.stringify(progress))
    backing.set(legacyKey, JSON.stringify({ ...emptyExams(), criticalStatus: { migrated: 'review' }, showFurigana: false }))
    const migrated = loadProgress()
    expect(migrated.verbs).toEqual(progress.verbs)
    expect(migrated.exams.criticalStatus).toEqual({ existing: 'known', migrated: 'review' })
    expect(migrated.exams.showFurigana).toBe(false)
    expect(backing.has(legacyKey)).toBe(false)
    expect(loadProgress()).toEqual(migrated)
  })

  it('retains the legacy key if the unified write fails, and retries safely', () => {
    backing.set(legacyKey, JSON.stringify({ criticalStatus: { item: 'known' } }))
    const set = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(loadProgress().exams.criticalStatus.item).toBe('known')
    expect(backing.has(legacyKey)).toBe(true)
    set.mockRestore()
    expect(loadProgress().exams.criticalStatus.item).toBe('known')
    expect(backing.has(legacyKey)).toBe(false)
  })

  it('round-trips live sections, history, mistakes, tasks, statuses and settings', () => {
    saveProgress(emptyProgress())
    const get = useExamStore.getState
    get().setAnswer('paper', 'vocab', 'q1', 2)
    get().toggleFlag('paper', 'vocab', 'q1')
    get().setElapsedSeconds('paper', 'vocab', 42)
    get().submitSection('paper', 'vocab', {
      correct: 0, total: 1, byFormat: { context: { correct: 0, total: 1 } },
      wrongQuestions: [{ questionId: 'q1', format: 'context' }], correctQuestionIds: [],
    })
    get().toggleBookmark('paper', 'vocab', 'q1', 'context')
    get().toggleTask('day1')
    get().setCriticalStatus('critical', 'review')
    get().setAuditStatus('audit', 'known')
    get().setShowFurigana(false)
    const exported = loadProgress()
    expect(exported.exams.history[0].id).toBeTypeOf('string')
    expect(exported.exams.attempts['paper:vocab']).toMatchObject({ answers: { q1: 2 }, flagged: { q1: true }, elapsedSeconds: 42, submitted: true })
    expect(parseImported(JSON.stringify(exported))).toEqual(exported)
    expect(applySession(exported, { answers: [], forms: [] }).exams).toEqual(exported.exams)
    expect(mergeProgress(exported, exported).exams).toEqual(exported.exams)
    expect(backing.has(legacyKey)).toBe(false)
    saveProgress(emptyProgress())
    expect(get().criticalStatus).toEqual({})
    saveProgress(exported)
    expect(get().criticalStatus).toEqual({ critical: 'review' })
  })

  it('rejects malformed exam fields at the import boundary', () => {
    for (const exams of [[], null, { attempts: { broken: {} } }, { criticalStatus: { item: 'bad' } }, { updates: { item: -1 } }]) {
      expect(() => parseImported(JSON.stringify({ ...emptyProgress(), exams }))).toThrow('Exam progress is malformed')
    }
  })
})
