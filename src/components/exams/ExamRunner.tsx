import { useEffect, useMemo, useState } from 'react'
import type {
  ExamFuriganaMap,
  ExamPaper,
  ExamQuestion,
  ExamSectionCode,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { attemptKey, mistakeKey, useExamStore } from '@/lib/exams/store'
import {
  estimateJlptN4Result,
  FORMAT_LABELS,
  scoreSection,
} from '@/lib/exams/scoring'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { SegmentedTabs, SegmentedTab } from '@/components/ui/segmented-tabs'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ExamText } from './ExamText'
import { PassageCard } from './PassageCard'
import { QuestionBreakdown } from './QuestionBreakdown'
import { ListeningPlayer } from './ListeningPlayer'
import { MondaiVisualBanner } from './MondaiVisualBanner'

const timer = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`

export function ExamRunner({
  paper,
  section,
  furiganaMap,
  onSectionChange,
  drill,
}: {
  paper: ExamPaper
  section: ExamSectionCode
  furiganaMap: ExamFuriganaMap
  onSectionChange: (s: ExamSectionCode) => void
  drill: boolean
}) {
  const t = useT(),
    store = useExamStore((s) => s)
  const { attempts, mistakes, showFurigana } = store
  const setElapsedSeconds = store.setElapsedSeconds
  const attempt = attempts[attemptKey(paper.id, section)]
  const answers = attempt?.answers ?? {},
    submitted = attempt?.submitted ?? false
  // the mode outlives a reload (the language switch reloads): falling back to study
  // mode in the middle of a timed test would show the answers
  const modeKey = `tori:exam-mode:${paper.id}`
  const [mode, setModeState] = useState<'study' | 'test'>(() =>
    sessionStorage.getItem(modeKey) === 'test' ? 'test' : 'study',
  )
  const setMode = (next: 'study' | 'test') => {
    sessionStorage.setItem(modeKey, next)
    setModeState(next)
  }
  const [paused, setPaused] = useState(false),
    [revealAll, setRevealAll] = useState(false)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [mondaiFilter, setMondaiFilter] = useState<number[]>([])
  const [confirm, setConfirm] = useState<'submit' | 'reset' | null>(null)
  const [drillAnswers, setDrillAnswers] = useState<Record<string, number>>({})
  // Freeze the drill batch: graduating an item must not move the question under the learner.
  const [drillIds] = useState(
    () =>
      new Set(
        Object.values(mistakes)
          .filter((m) => m.examId === paper.id && m.section === section)
          .map((m) => m.questionId),
      ),
  )
  const raw = paper.sections[section] ?? []
  const activeAnswers = drill ? drillAnswers : answers
  const visible = raw
    .filter(
      (m) => !mondaiFilter.length || mondaiFilter.includes(m.mondaiNumber),
    )
    .map((m) =>
      drill
        ? { ...m, questions: m.questions.filter((q) => drillIds.has(q.id)) }
        : m,
    )
    .filter((m) => m.questions.length)
  const questions = raw.flatMap((m) => m.questions)
  const answered = questions.filter((q) => answers[q.id] !== undefined).length
  const score = scoreSection(raw, answers)
  const minutes =
    paper.sectionMeta.find((m) => m.code === section)?.recommendedMinutes ?? 25
  const elapsed = attempt?.elapsedSeconds ?? 0
  useEffect(() => {
    if (mode !== 'test' || submitted || paused || drill) return
    let last = Date.now()
    const id = window.setInterval(() => {
      const now = Date.now(),
        seconds = Math.floor((now - last) / 1000)
      if (seconds < 1) return
      last += seconds * 1000
      const current =
        useExamStore.getState().attempts[attemptKey(paper.id, section)]
          ?.elapsedSeconds ?? 0
      setElapsedSeconds(paper.id, section, current + seconds)
    }, 1000)
    return () => window.clearInterval(id)
  }, [mode, submitted, paused, drill, paper.id, section, setElapsedSeconds])
  const estimate = useMemo(() => {
    const scores: Partial<
      Record<ExamSectionCode, { correct: number; total: number }>
    > = {}
    for (const meta of paper.sectionMeta) {
      const a = attempts[attemptKey(paper.id, meta.code)]
      if (a?.submitted && a.lastScore) scores[meta.code] = a.lastScore
    }
    return estimateJlptN4Result(scores)
  }, [attempts, paper])
  const isRevealed = (id: string) =>
    (!drill && submitted) ||
    (mode === 'study' &&
      (revealAll || revealed[id] || activeAnswers[id] !== undefined))
  const choose = (q: ExamQuestion, i: number) => {
    if ((!drill && submitted) || (drill && drillAnswers[q.id] !== undefined))
      return
    if (drill) {
      setDrillAnswers((prev) => ({ ...prev, [q.id]: i }))
      store.markMistakeResult(
        mistakeKey(paper.id, section, q.id),
        i === q.answerIndex,
      )
    } else store.setAnswer(paper.id, section, q.id, i)
    if (mode === 'study') setRevealed((prev) => ({ ...prev, [q.id]: true }))
  }
  const text = (s: string, hide = false) => (
    <ExamText
      text={s}
      furiganaMap={furiganaMap}
      showFurigana={showFurigana}
      hideUnderlineFurigana={hide}
    />
  )
  return (
    <div className="min-w-0 space-y-5">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">{t(paper.title)}</h2>
        <p className="text-sm text-muted-foreground">{t(paper.sourceNote)}</p>
        {paper.referenceVideoUrl && (
          <a
            href={paper.referenceVideoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-sm underline underline-offset-4"
          >
            {t({ en: 'Reference Video ↗', vi: 'Video Chữa Đề ↗' })}
          </a>
        )}
      </div>
      <SegmentedTabs
        className="flex w-fit max-w-full flex-wrap"
        aria-label={L('Exam Sections', 'Các phần thi')}
      >
        {paper.sectionMeta.map((meta) => (
          <SegmentedTab
            key={meta.code}
            active={section === meta.code}
            onClick={() => onSectionChange(meta.code)}
          >
            {t(meta.title)} · {meta.questionCount}
          </SegmentedTab>
        ))}
      </SegmentedTabs>
      <div className="flex flex-wrap items-center gap-2">
        {!drill && (
          <SegmentedTabs aria-label={L('Exam Mode', 'Chế độ làm bài')}>
            <SegmentedTab
              active={mode === 'study'}
              onClick={() => setMode('study')}
            >
              {L('Study', 'Tự học')}
            </SegmentedTab>
            <SegmentedTab
              active={mode === 'test'}
              onClick={() => {
                setMode('test')
                setRevealAll(false)
              }}
            >
              {L('Timed Test', 'Thi bấm giờ')}
            </SegmentedTab>
          </SegmentedTabs>
        )}
        <Chip
          active={showFurigana}
          onClick={() => store.setShowFurigana(!showFurigana)}
        >
          Furigana
        </Chip>
        {mode === 'study' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRevealAll((v) => !v)}
          >
            {revealAll ? L('Hide Solutions', 'Ẩn đáp án') : L('Reveal All', 'Hiện tất cả')}
          </Button>
        )}
        {drill ? (
          <>
            <span className="text-sm">
              {L('Mistake Drill', 'Luyện câu sai')} · {Object.keys(drillAnswers).length}/{drillIds.size}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDrillAnswers({})
                setRevealed({})
                setRevealAll(false)
              }}
            >
              {L('Retry Batch', 'Làm lại loạt này')}
            </Button>
          </>
        ) : (
          <>
            <span className="text-sm tabular-nums">
              {L(`${answered}/${questions.length} Answered`, `Đã làm ${answered}/${questions.length}`)}
            </span>
            {mode === 'test' && (
              <>
                <span
                  role="timer"
                  aria-label={L('Elapsed Time', 'Thời gian đã làm')}
                  className="font-mono text-sm"
                >
                  {timer(elapsed)} / {minutes}:00
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={submitted}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? L('Resume', 'Tiếp tục') : L('Pause', 'Tạm dừng')}
                </Button>
              </>
            )}
            {!submitted && (
              <Button size="sm" onClick={() => setConfirm('submit')}>
                {L('Submit Section', 'Nộp phần này')}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirm('reset')}
            >
              {L('Reset Section', 'Làm lại phần này')}
            </Button>
          </>
        )}
      </div>
      {mode === 'test' && elapsed >= minutes * 60 && !submitted && (
        <p role="status" className="text-sm">
          {t({
            en: 'Recommended time reached. Submit when ready.',
            vi: 'Đã hết thời gian khuyến nghị. Nộp bài khi sẵn sàng.',
          })}
        </p>
      )}
      {submitted && !drill && (
        <section
          className="space-y-3 rounded-lg border p-4"
          aria-label={L('Section Results', 'Kết quả phần thi')}
        >
          <h3 className="text-lg font-semibold">
            {score.correct}/{score.total} · {score.percent}%
          </h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <span>
              {L('Language + Reading:', 'Kiến thức ngôn ngữ + Đọc hiểu:')}{' '}
              {estimate.knowledgeReadingScore ?? '—'}/120 (≥38)
            </span>
            <span>
              {L('Listening:', 'Nghe hiểu:')} {estimate.listeningScore ?? '—'}/60 (≥19)
            </span>
            <span>
              {L('Total:', 'Tổng:')} {estimate.totalScore ?? '—'}/180 (≥90)
            </span>
          </div>
          <p className="text-sm">
            {estimate.passed === null
              ? L('Complete Both Scoring Groups', 'Hoàn thành cả hai nhóm điểm')
              : estimate.passed
                ? L('Estimated Pass', 'Ước tính đạt')
                : L('Below Pass Marks', 'Chưa đạt mức đỗ')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t({
              en: 'Proportional study estimate, not official IRT scaling. Incomplete written sections are extrapolated from available sections.',
              vi: 'Ước lượng theo tỷ lệ để ôn tập, không phải điểm IRT chính thức. Phần viết chưa hoàn tất được ngoại suy từ các phần đã làm.',
            })}
          </p>
          {Object.entries(score.byFormat).map(([format, s]) => (
            <p key={format} className="text-sm">
              {t(FORMAT_LABELS[format as keyof typeof FORMAT_LABELS])}:{' '}
              {s.correct}/{s.total}
            </p>
          ))}
        </section>
      )}
      <div
        className="flex flex-wrap gap-1"
        role="group"
        aria-label={L('Mondai Filter', 'Lọc Mondai')}
      >
        <Button
          size="xs"
          variant="ghost"
          onClick={() =>
            setMondaiFilter(
              mondaiFilter.length ? [] : raw.map((m) => m.mondaiNumber),
            )
          }
        >
          Mondai
        </Button>
        {raw.map((m) => (
          <Chip
            key={m.mondaiNumber}
            active={mondaiFilter.includes(m.mondaiNumber)}
            onClick={() =>
              setMondaiFilter((prev) =>
                prev.includes(m.mondaiNumber)
                  ? prev.filter((n) => n !== m.mondaiNumber)
                  : [...prev, m.mondaiNumber],
              )
            }
          >
            {m.mondaiNumber}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap gap-1" aria-label={L('Question Navigator', 'Chuyển nhanh câu hỏi')}>
        {visible
          .flatMap((m) => m.questions)
          .map((q) => (
            <Button
              key={q.id}
              size="xs"
              variant="outline"
              onClick={() =>
                document
                  .getElementById(`exam-q-${q.id}`)
                  ?.scrollIntoView({ block: 'center' })
              }
            >
              {q.number}
              {attempt?.flagged[q.id] ? ' ⚑' : ''}
              {activeAnswers[q.id] !== undefined ? ' ·' : ''}
            </Button>
          ))}
      </div>
      {drill && !visible.length && (
        <p className="text-sm text-muted-foreground">
          {L('No Mistakes In This Section.', 'Không có câu sai trong phần này.')}
        </p>
      )}
      {visible.map((m) => (
        <section key={m.mondaiNumber} className="min-w-0 space-y-4">
          <div className="border-b pb-3">
            <h3 className="font-semibold">
              Mondai {m.mondaiNumber} · {t(m.title)}
            </h3>
            <p className="mt-2">{text(m.instructionJa)}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(m.strategyTip)}
            </p>
            {section === 'listening' && (
              <MondaiVisualBanner
                format={m.format}
                mondaiNumber={m.mondaiNumber}
              />
            )}
          </div>
          {m.questions.map((q, i) => {
            const reveal = !!isRevealed(q.id),
              selected = activeAnswers[q.id]
            const passage = m.passages.find((p) => p.id === q.passageId)
            const showPassage =
              passage &&
              !m.questions
                .slice(0, i)
                .some((prev) => prev.passageId === q.passageId)
            const evidence = m.questions
              .filter((x) => x.passageId === q.passageId && isRevealed(x.id))
              .flatMap((x) =>
                x.solution.evidenceQuote ? [x.solution.evidenceQuote] : [],
              )
            const hideReading =
              m.format === 'kanji_reading' || m.format === 'kanji_writing'
            return (
              <div key={q.id} className="min-w-0 space-y-3">
                {showPassage && (
                  <PassageCard
                    passage={passage}
                    furiganaMap={furiganaMap}
                    showFurigana={showFurigana}
                    evidence={evidence}
                    allowTranslation={mode === 'study' || submitted}
                  />
                )}
                <article
                  id={`exam-q-${q.id}`}
                  className="min-w-0 scroll-mt-4 space-y-3 rounded-lg border p-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-medium">
                      {L(`Question ${q.number}`, `Câu ${q.number}`)}
                      {passage ? (
                        <span
                          lang="ja"
                          className="ml-2 text-xs text-muted-foreground"
                        >
                          {passage.title}
                        </span>
                      ) : null}
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      <Chip
                        active={!!attempt?.flagged[q.id]}
                        onClick={() =>
                          store.toggleFlag(paper.id, section, q.id)
                        }
                      >
                        {L('Flag', 'Gắn cờ')}
                      </Chip>
                      <Chip
                        active={
                          !!mistakes[mistakeKey(paper.id, section, q.id)]
                            ?.bookmarked
                        }
                        onClick={() =>
                          store.toggleBookmark(
                            paper.id,
                            section,
                            q.id,
                            m.format,
                          )
                        }
                      >
                        {L('Save', 'Lưu')}
                      </Chip>
                    </div>
                  </div>
                  <p className="whitespace-pre-line leading-loose">
                    {text(q.promptJa, hideReading && !reveal)}
                  </p>
                  {section === 'listening' && (
                    <ListeningPlayer
                      question={q}
                      format={m.format}
                      selectedIndex={selected}
                      revealed={reveal}
                      onSelectChoice={
                        (!drill && submitted) ||
                        (drill && selected !== undefined)
                          ? undefined
                          : (idx) => choose(q, idx)
                      }
                      furiganaMap={furiganaMap}
                      showFurigana={showFurigana}
                    />
                  )}
                  <div
                    className="grid min-w-0 gap-2 sm:grid-cols-2"
                    role="group"
                    aria-label={L(`Question ${q.number} Choices`, `Lựa chọn câu ${q.number}`)}
                  >
                    {q.choices.map((choice, idx) => (
                      <Button
                        key={idx}
                        variant="outline"
                        disabled={
                          (!drill && submitted) ||
                          (drill && selected !== undefined)
                        }
                        aria-pressed={selected === idx}
                        onClick={() => choose(q, idx)}
                        className={`h-auto min-h-10 w-full min-w-0 justify-start whitespace-normal px-3 py-2 text-left ${selected === idx ? 'border-foreground bg-muted' : ''}`}
                      >
                        <span className="font-mono text-xs">{idx + 1}.</span>
                        <span className="min-w-0">
                          {section === 'listening' &&
                          (m.format === 'quick_response' ||
                            m.format === 'utterance_expression') &&
                          !reveal
                            ? `(${idx + 1})`
                            : text(choice, hideReading && !reveal)}
                          {reveal && idx === q.answerIndex
                            ? ' ✓'
                            : reveal && selected === idx
                              ? ' ✕'
                              : ''}
                        </span>
                      </Button>
                    ))}
                  </div>
                  {mode === 'study' && !reveal && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setRevealed((prev) => ({ ...prev, [q.id]: true }))
                      }
                    >
                      {L('Check Answer', 'Xem đáp án')}
                    </Button>
                  )}
                  {reveal && (
                    <QuestionBreakdown
                      question={q}
                      selectedIndex={selected}
                      furiganaMap={furiganaMap}
                      showFurigana={showFurigana}
                    />
                  )}
                </article>
              </div>
            )
          })}
        </section>
      ))}
      <Dialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
      >
        <DialogContent>
          <DialogTitle>
            {confirm === 'reset'
              ? L('Reset Section?', 'Làm lại phần này?')
              : L('Submit Section?', 'Nộp phần này?')}
          </DialogTitle>
          <DialogDescription>
            {confirm === 'reset'
              ? L(
                  'Clear answers and timer for this section. History and saved mistakes remain.',
                  'Xóa đáp án và đồng hồ của phần này. Lịch sử và sổ lỗi sai vẫn được giữ.',
                )
              : L(
                  `${answered}/${questions.length} answered. Unanswered questions count as incorrect.`,
                  `Đã làm ${answered}/${questions.length} câu. Câu bỏ trống tính là sai.`,
                )}
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              {L('Cancel', 'Hủy')}
            </Button>
            <Button
              onClick={() => {
                if (confirm === 'submit')
                  store.submitSection(paper.id, section, score)
                else {
                  store.resetSectionAttempt(paper.id, section)
                  setRevealed({})
                  setRevealAll(false)
                }
                setConfirm(null)
              }}
            >
              {confirm === 'reset' ? L('Reset', 'Làm lại') : L('Submit', 'Nộp bài')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
