import { useWordGloss } from '@/components/verbs/word-gloss'
import { generateLocalizedVocabSession } from '@/components/quiz/vocab-session'
import { loadCourseWords, courseVerbQuizWords } from '@/components/quiz/course-source'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { toHiragana } from 'wanakana'
import { KanaInput } from '@/components/quiz/KanaInput'
import {
  QuizDisplayToggles,
  quizDisplayAttrs,
  useQuizDisplay,
} from '@/components/quiz/QuizDisplayToggles'
import { QuizLeaveGuard } from '@/components/quiz/QuizLeaveGuard'
import { VocabAnswerFeedback } from '@/components/quiz/VocabAnswerFeedback'
import {
  VocabSessionSummary,
  type VocabQuestionResult,
} from '@/components/quiz/VocabSessionSummary'
import { Badge } from '@/components/ui/badge'
import { Furigana } from '@/components/verbs/Furigana'
import { PosBadge } from '@/components/vocab/PosBadge'
import { loadVerbLevels, loadVocabLevels } from '@/lib/data/loader'
import type { VocabEntry } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { useProgress } from '@/lib/progress/context'
import type { VocabQuestion } from '@/lib/quiz/vocab-engine'
import { parseVocabConfig, sanitizeVocabSearch } from '@/components/quiz/vocab-config'
import { requestAutoSync } from '@/lib/sync/bootstrap'

export const Route = createFileRoute('/quiz/vocab/session')({
  validateSearch: sanitizeVocabSearch,
  component: VocabQuizSessionPage,
})

type State =
  | { phase: 'loading' }
  | {
      phase: 'question' | 'feedback' | 'done'
      questions: VocabQuestion[]
      index: number
      results: VocabQuestionResult[]
    }

type Action =
  | { type: 'init'; questions: VocabQuestion[] }
  | { type: 'answer'; given: string; correct: boolean }
  | { type: 'next' }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'init':
      return { phase: 'question', questions: action.questions, index: 0, results: [] }
    case 'answer': {
      if (state.phase !== 'question') return state
      const result: VocabQuestionResult = {
        question: state.questions[state.index],
        given: action.given,
        correct: action.correct,
      }
      return { ...state, phase: 'feedback', results: [...state.results, result] }
    }
    case 'next': {
      if (state.phase !== 'feedback') return state
      const nextIndex = state.index + 1
      return nextIndex >= state.questions.length
        ? { ...state, phase: 'done' }
        : { ...state, phase: 'question', index: nextIndex }
    }
  }
}

function checkTyped(question: VocabQuestion, raw: string): boolean {
  const typed = toHiragana(raw.trim())
  return typed === toHiragana(question.word.kana) || raw.trim() === question.word.kanji
}

const PROMPTS = {
  reading: L('Type the reading', 'Gõ cách đọc'),
  recall: L('Type the Japanese word', 'Gõ từ tiếng Nhật'),
  meaning: L('Pick the meaning', 'Chọn nghĩa đúng'),
  word: L('Pick the Japanese word', 'Chọn từ tiếng Nhật'),
} as const

function VocabQuizSessionPage() {
  const meaning = useWordGloss()
  const search = Route.useSearch()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const config = useMemo(() => parseVocabConfig(search), [JSON.stringify(search)])
  const [words, setWords] = useState<{ vocab: VocabEntry[]; verbs: VocabEntry[] } | null>(null)
  const [state, dispatch] = useReducer(reducer, { phase: 'loading' })
  const { progress, recordSession } = useProgress()
  const [display, setDisplay] = useQuizDisplay()

  // quiz start: pull the freshest cross-device progress before answering
  // begins (silent + fire-and-forget; the session itself is unaffected)
  useEffect(() => {
    requestAutoSync()
  }, [])

  const progressRef = useRef(progress)
  progressRef.current = progress
  const seenCount = useCallback(
    (wordId: string) => progressRef.current.verbs[wordId]?.seen ?? 0,
    [],
  )

  useEffect(() => {
    let alive = true
    const loading = config.chapters.length
      ? loadCourseWords(config.chapters, config.verbs ? undefined : 'vocab')
      : Promise.all([loadVocabLevels(config.levels), config.verbs ? loadVerbLevels(config.levels) : Promise.resolve([])]).then(([vocab, verbs]) => ({ vocab, verbs }))
    loading.then(({ vocab, verbs }) => {
      if (!alive) return
      const loaded = { vocab, verbs: courseVerbQuizWords(verbs) }
      setWords(loaded)
      dispatch({
        type: 'init',
        questions: generateLocalizedVocabSession(config, loaded.vocab, loaded.verbs, seenCount),
      })
    })
    return () => {
      alive = false
    }
  }, [config, seenCount])

  const retry = useCallback(() => {
    if (words)
      dispatch({
        type: 'init',
        questions: generateLocalizedVocabSession(config, words.vocab, words.verbs, seenCount),
      })
  }, [words, config, seenCount])

  const onNext = useCallback(() => dispatch({ type: 'next' }), [])

  // commit results exactly once per finished session
  const recordedFor = useRef<VocabQuestion[] | null>(null)
  useEffect(() => {
    if (state.phase !== 'done' || recordedFor.current === state.questions) return
    recordedFor.current = state.questions
    recordSession({
      answers: state.results.map((r) => ({
        verbId: r.question.word.id,
        correct: r.correct,
        // dictionary-form verbs mixed into the vocab quiz keep their verb id
        kind: r.question.verb ? ('verb' as const) : ('vocab' as const),
      })),
      forms: [],
      kind: 'vocab',
    })
  }, [state, recordSession])

  if (state.phase === 'loading') {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        {L('Loading…', 'Đang tải…')}
      </div>
    )
  }

  if (state.questions.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">
          {L(
            'No words match this quiz setup — try different levels or word types.',
            'Không có từ nào khớp cài đặt này. Hãy thử cấp độ hoặc loại từ khác.',
          )}
        </p>
        <Link
          to="/quiz/vocab"
          className="mt-3 inline-block text-primary underline-offset-2 hover:underline"
        >
          {L('Back to quiz setup', 'Quay lại cài đặt')}
        </Link>
      </div>
    )
  }

  if (state.phase === 'done') {
    return (
      <div className="mx-auto max-w-xl">
        <VocabSessionSummary results={state.results} onRetry={retry} chapters={config.chapters} />
      </div>
    )
  }

  const question = state.questions[state.index]
  const lastResult = state.results[state.results.length - 1]

  return (
    <div className="mx-auto max-w-xl space-y-5" {...quizDisplayAttrs(display)}>
      {/* leaving mid-session loses progress — confirm first */}
      <QuizLeaveGuard active />
      {/* progress */}
      <div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {L(
              `Question ${state.index + 1} / ${state.questions.length}`,
              `Câu ${state.index + 1} / ${state.questions.length}`,
            )}
          </span>
          <span>
            {L(
              `${state.results.filter((r) => r.correct).length} correct`,
              `Đúng ${state.results.filter((r) => r.correct).length}`,
            )}
          </span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
          {/* scaleX, not width: transform stays off the layout/paint path */}
          <div
            className="h-full w-full origin-left bg-primary transition-transform duration-150 ease-snap"
            style={{ transform: `scaleX(${state.index / state.questions.length})` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          {/* navigating away triggers the leave confirmation */}
          <Link
            to="/quiz/vocab"
            className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
            title={L('Exit this quiz', 'Thoát bài luyện tập')}
          >
            <LogOut className="size-3.5 rotate-180" /> {L('Exit', 'Thoát')}
          </Link>
          <QuizDisplayToggles display={display} onChange={setDisplay} />
        </div>
      </div>

      {/* the question */}
      <div className="rounded-lg border p-5 text-center">
        {question.kind === 'recall' || question.kind === 'word' ? (
          <div className="text-2xl leading-snug">{meaning(question.word, true)}</div>
        ) : question.kind === 'reading' ? (
          // plain text — furigana would give the answer away
          <div lang="ja" className="text-4xl leading-tight">
            {question.word.kanji}
          </div>
        ) : (
          <Furigana segments={question.word.furigana} className="text-4xl leading-tight" />
        )}
        <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <span className="quiz-info">
            {question.verb ? (
              <Badge variant="outline" className="px-1.5 font-normal text-muted-foreground">
                {L('Verb', 'Động từ')}
              </Badge>
            ) : (
              <PosBadge pos={question.word.pos} />
            )}
          </span>
          {PROMPTS[question.kind]}
        </div>
      </div>

      {state.phase === 'question' ? (
        question.kind === 'meaning' ? (
          <MeaningChoices
            key={state.index}
            choices={question.choiceWords!.map((word) => word.id)}
            labels={question.choiceWords?.map((word) => meaning(word, true))}
            onSelect={(choice) =>
              dispatch({ type: 'answer', given: choice, correct: choice === question.word.id })
            }
          />
        ) : question.kind === 'word' ? (
          <WordChoices
            key={state.index}
            choices={question.wordChoices!}
            onSelect={(choice) =>
              dispatch({ type: 'answer', given: choice.kanji, correct: choice.id === question.word.id })
            }
          />
        ) : (
          <KanaInput
            key={state.index}
            onSubmit={(raw) =>
              dispatch({ type: 'answer', given: raw, correct: checkTyped(question, raw) })
            }
          />
        )
      ) : (
        <VocabAnswerFeedback
          question={question}
          given={lastResult.given}
          correct={lastResult.correct}
          isLast={state.index + 1 >= state.questions.length}
          onNext={onNext}
        />
      )}
    </div>
  )
}

/** EN → JA: the meaning is on screen, the options are Japanese words. */
function WordChoices({
  choices,
  onSelect,
}: {
  choices: VocabEntry[]
  onSelect: (choice: VocabEntry) => void
}) {
  // number keys 1–4 select an option
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= choices.length) onSelect(choices[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choices, onSelect])

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {choices.map((choice, i) => (
        <button
          key={choice.id}
          type="button"
          onClick={() => onSelect(choice)}
          className="fx flex items-center gap-3 rounded-md border p-3 text-left"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded border text-xs text-muted-foreground">
            {i + 1}
          </span>
          {/* readings don't spoil an EN→JA match; the session-wide
              Furigana toggle ([data-quiz-ruby]) governs them anyway */}
          <Furigana segments={choice.furigana} className="text-xl leading-tight" />
        </button>
      ))}
    </div>
  )
}

function MeaningChoices({
  choices,
  labels,
  onSelect,
}: {
  choices: string[]
  labels?: string[]
  onSelect: (choice: string) => void
}) {
  // number keys 1–4 select an option
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= choices.length) onSelect(choices[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choices, onSelect])

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {choices.map((choice, i) => (
        <button
          key={choice}
          type="button"
          onClick={() => onSelect(choice)}
          className="fx flex items-center gap-3 rounded-md border p-3 text-left"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded border text-xs text-muted-foreground">
            {i + 1}
          </span>
          <span className="text-base">{labels?.[i] ?? choice}</span>
        </button>
      ))}
    </div>
  )
}
