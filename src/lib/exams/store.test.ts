import { beforeEach, describe, expect, it } from 'vitest'
import type { ExamMondai } from '@/lib/tori/exam-types'
import { estimateJlptN4Result, scoreSection } from './scoring'
import { attemptKey, mistakeKey, parseSavedState, useExamStore } from './store'

const mondais: ExamMondai[] = [
  {
    mondaiNumber: 1,
    format: 'context',
    title: { en: 'Context', vi: 'Ngữ Cảnh' },
    instructionJa: '',
    strategyTip: { en: '', vi: '' },
    passages: [],
    questions: [0, 1, 2].map((i) => ({
      id: `q${i}`,
      number: i + 1,
      promptJa: '問題',
      choices: ['A', 'B', 'C', 'D'],
      answerIndex: i,
      solution: {
        translation: { en: '', vi: '' },
        explanation: { en: '', vi: '' },
        choiceNotes: [],
      },
    })),
  },
]
const get = useExamStore.getState
const key = mistakeKey('paper', 'vocab', 'q1')

beforeEach(() => get().reset())
describe('exam scoring and persistence', () => {
  it('counts unanswered questions as wrong and buckets results by format', () => {
    const result = scoreSection(mondais, { q0: 0, q1: 3 })
    expect(result).toMatchObject({
      correct: 1,
      total: 3,
      percent: 33,
      byFormat: { context: { correct: 1, total: 3 } },
      correctQuestionIds: ['q0'],
    })
    expect(result.wrongQuestions.map((q) => q.questionId)).toEqual(['q1', 'q2'])
    expect(scoreSection([], {})).toMatchObject({ total: 0, percent: 0 })
  })
  it('preserves section scores, rejects edits and duplicate submissions, and preserves every completed attempt', () => {
    get().setAnswer('paper', 'vocab', 'q0', 0)
    get().submitSection('paper', 'vocab', scoreSection(mondais, { q0: 0 }))
    get().setAnswer('paper', 'vocab', 'q0', 2)
    get().submitSection('paper', 'vocab', scoreSection(mondais, {}))
    expect(get().attempts[attemptKey('paper', 'vocab')].answers.q0).toBe(0)
    expect(get().history).toHaveLength(1)
    expect(get().mistakes[key].wrongCount).toBe(1)
    for (let i = 0; i < 55; i++) {
      get().resetSectionAttempt('paper', 'vocab')
      get().submitSection('paper', 'vocab', scoreSection(mondais, {}))
    }
    expect(get().history).toHaveLength(56)
    get().resetSectionAttempt('paper', 'vocab')
    expect(get().mistakes[key].wrongCount).toBe(56)
  })
  it('retires mistakes after two consecutive correct retries and resets a broken streak', () => {
    get().submitSection('paper', 'vocab', scoreSection(mondais, {}))
    get().markMistakeResult(key, true)
    get().markMistakeResult(key, false)
    expect(get().mistakes[key]).toMatchObject({
      correctStreak: 0,
      wrongCount: 2,
    })
    get().markMistakeResult(key, true)
    expect(get().mistakes[key].correctStreak).toBe(1)
    get().markMistakeResult(key, true)
    expect(get().mistakes[key]).toBeUndefined()
  })
  it('keeps bookmarked mistakes through mastery and removes bookmark-only entries on unsave', () => {
    get().toggleBookmark('paper', 'vocab', 'q1', 'context')
    get().markMistakeResult(key, true)
    get().markMistakeResult(key, true)
    expect(get().mistakes[key]).toMatchObject({
      bookmarked: true,
      correctStreak: 2,
    })
    get().toggleBookmark('paper', 'vocab', 'q1', 'context')
    expect(get().mistakes[key]).toBeUndefined()
    get().submitSection('paper', 'vocab', scoreSection(mondais, {}))
    get().toggleBookmark('paper', 'vocab', 'q1', 'context')
    get().resetSectionAttempt('paper', 'vocab')
    get().submitSection('paper', 'vocab', scoreSection(mondais, { q1: 1 }))
    get().resetSectionAttempt('paper', 'vocab')
    get().submitSection('paper', 'vocab', scoreSection(mondais, { q1: 1 }))
    expect(get().mistakes[key]).toMatchObject({
      bookmarked: true,
      correctStreak: 2,
    })
  })
  it('requires all pass thresholds and reports incomplete score groups', () => {
    expect(
      estimateJlptN4Result({ vocab: { correct: 1, total: 1 } }),
    ).toMatchObject({ totalScore: null, passed: null })
    expect(
      estimateJlptN4Result({
        vocab: { correct: 1, total: 1 },
        listening: { correct: 0, total: 1 },
      }),
    ).toMatchObject({
      totalScore: 120,
      passedTotal: true,
      passedListening: false,
      passed: false,
    })
    expect(
      estimateJlptN4Result({
        vocab: { correct: 1, total: 2 },
        grammar: { correct: 1, total: 2 },
        reading: { correct: 1, total: 2 },
        listening: { correct: 1, total: 2 },
      }),
    ).toMatchObject({ totalScore: 90, passed: true })
  })
  it('round-trips valid state, rejects corrupt fields and ignores saved actions', () => {
    get().setAnswer('paper', 'vocab', 'q0', 1)
    get().toggleTask('day-1')
    get().setCriticalStatus('grammar-1', 'review')
    const parsed = parseSavedState(JSON.stringify(get()))
    expect(parsed).toMatchObject({
      attempts: get().attempts,
      completedTasks: { 'day-1': true },
      criticalStatus: { 'grammar-1': 'review' },
    })
    expect(parseSavedState('{')).toEqual({})
    expect(
      parseSavedState(
        JSON.stringify({
          ...get(),
          attempts: { bad: {} },
          history: [null],
          mistakes: { bad: { section: 'x' } },
          criticalStatus: { bad: 'oops' },
          setAnswer: 'overwrite',
        }),
      ),
    ).toEqual({
      completedTasks: { 'day-1': true },
      auditStatus: {},
      showFurigana: true,
      updates: get().updates,
    })
    get().setAnswer('bad', 'vocab', 'q0', NaN)
    get().setElapsedSeconds('bad', 'vocab', -1)
    expect(get().attempts['bad:vocab']).toBeUndefined()
  })
})
