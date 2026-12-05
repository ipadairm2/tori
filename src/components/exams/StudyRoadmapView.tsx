import type { StudyPlanData } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useGloss, useT } from '@/lib/tori/gloss'
import { formatGrammarPattern, useGrammarIndex } from '@/lib/tori/grammar-index'
import { useExamStore, attemptKey } from '@/lib/exams/store'
import { GrammarRefChip } from '@/components/course/GrammarRef'
import {
  aggregateFormatStats,
  estimateJlptN4Result,
  FORMAT_LABELS,
} from '@/lib/exams/scoring'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { RevisionList } from './critical/RevisionList'
import { TaskLink } from './TaskLink'

// the plan's focus tags are plain English strings in the course data
const TAG_VI: Record<string, string> = {
  'Diagnostic': 'Chẩn đoán',
  'Vocab': 'Từ vựng',
  'Grammar': 'Ngữ pháp',
  'Reading': 'Đọc hiểu',
  'Listening': 'Nghe hiểu',
  'Day+1': 'Sau 1 ngày',
  'Day+3': 'Sau 3 ngày',
  'Day+7': 'Sau 7 ngày',
  '07/2026 Audit': 'Soát đề 07/2026',
  'Transitivity': 'Tự/tha động từ',
  'Verb Forms': 'Thể động từ',
  'Simulation': 'Thi thử',
  'Written': 'Phần viết',
  'Usage': 'Cách dùng',
  'Star Order': 'Xếp câu ★',
  'Interleaved': 'Trộn dạng',
  'Homophones': 'Từ đồng âm',
  'Listening M3/M4': 'Nghe M3/M4',
  'Stamina 55m': 'Sức bền 55 phút',
  'Passive': 'Bị động',
  'Zero Mistakes': 'Không lỗi',
  '25 Patterns': '25 mẫu',
  'Counters': 'Lượng từ',
  'Dress Rehearsal': 'Tổng duyệt',
  'Taper': 'Giảm tải',
  '07/2026 Traps': 'Bẫy 07/2026',
  'Sleep Early': 'Ngủ sớm',
  'Exam Day': 'Ngày thi',
  'Warm-up': 'Khởi động',
}

export function StudyRoadmapView({ plan }: { plan: StudyPlanData }) {
  const t = useT(),
    gloss = useGloss(),
    {
      completedTasks,
      toggleTask,
      history,
      mistakes,
      attempts,
      criticalStatus,
      setCriticalStatus,
    } = useExamStore((s) => s)
  const grammarIndex = useGrammarIndex()
  const tasks = plan.days.flatMap((d) => d.tasks)
  const stats = aggregateFormatStats(history)
  const paperIds = [...new Set(history.map((h) => h.examId))]
  const { scoringGuide: guide } = plan
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">
          {t({ en: 'JLPT N4 Review Sprint', vi: 'Tổng Ôn JLPT N4' })} ·{' '}
          {plan.examDate}
        </h2>
        <p className="text-sm text-muted-foreground">
          {tasks.filter((x) => completedTasks[x.id]).length}/{tasks.length}{' '}
          {L('Tasks', 'nhiệm vụ')} · {Object.keys(mistakes).length}{' '}
          {L('Active Mistakes', 'lỗi đang ôn')}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {plan.scientificPrinciples.map((p) => (
          <article key={p.id} className="space-y-2 rounded-lg border p-3">
            <h3 className="font-medium">{t(p.title)}</h3>
            <p className="text-sm text-muted-foreground">{t(p.summary)}</p>
          </article>
        ))}
      </div>
      <section className="space-y-3 rounded-lg border p-4">
        <h3 className="font-semibold">
          {L('N4 Pass Criteria & Pacing', 'Điểm đỗ N4 & phân bổ thời gian')}
        </h3>
        <p className="text-sm">
          {L('Total', 'Tổng')} ≥ {guide.passTotal}/{guide.totalMax} ·{' '}
          {L('Language + Reading', 'Kiến thức ngôn ngữ + Đọc hiểu')} ≥{' '}
          {guide.passKnowledgeReading}/{guide.knowledgeReadingMax} ·{' '}
          {L('Listening', 'Nghe hiểu')} ≥ {guide.passListening}/
          {guide.listeningMax}
        </p>
        {guide.sections.map((sec) => (
          <div key={sec.code} className="border-t pt-2 text-sm">
            <p className="font-medium">
              {t(sec.title)} ·{' '}
              {L(`${sec.officialMinutes}m`, `${sec.officialMinutes} phút`)} ·{' '}
              {L(`${sec.questionCount} Questions`, `${sec.questionCount} câu`)}
            </p>
            <p className="mt-1 text-muted-foreground">{t(sec.pacingAdvice)}</p>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">
          {L('Weakness Radar', 'Điểm yếu theo dạng bài')}
        </h3>
        {stats.length ? (
          stats.map((stat) => (
            <div
              key={stat.format}
              className="flex flex-wrap justify-between gap-2 border-b pb-2 text-sm"
            >
              <span>{t(FORMAT_LABELS[stat.format])}</span>
              <span className="font-mono">
                {stat.correct}/{stat.total} · {stat.accuracy}%
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            {L(
              'Complete A Section To Build Your Radar.',
              'Hoàn thành một phần thi để xem thống kê điểm yếu.',
            )}
          </p>
        )}
      </section>
      {paperIds.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">
            {L('Latest Paper Estimates', 'Ước tính điểm các đề gần đây')}
          </h3>
          {paperIds.map((id) => {
            const scores = Object.fromEntries(
              (['vocab', 'grammar', 'reading', 'listening'] as const).flatMap(
                (section) => {
                  const a = attempts[attemptKey(id, section)]
                  return a?.submitted && a.lastScore
                    ? [[section, a.lastScore]]
                    : []
                },
              ),
            )
            const estimate = estimateJlptN4Result(scores)
            return (
              <p key={id} className="text-sm">
                {id} · {estimate.totalScore ?? '—'}/180 ·{' '}
                {estimate.passed === null
                  ? L('Incomplete', 'Chưa đủ phần')
                  : estimate.passed
                    ? L('Estimated Pass', 'Ước tính đạt')
                    : L('Below Pass Marks', 'Chưa đạt mức đỗ')}
              </p>
            )
          })}
          <p className="text-xs text-muted-foreground">
            {L(
              'Proportional study estimates; official JLPT uses IRT scaling.',
              'Ước lượng theo tỷ lệ để ôn tập; JLPT chính thức chấm theo thang IRT.',
            )}
          </p>
        </section>
      )}
      <section className="space-y-3">
        <h3 className="font-semibold">{L('Daily Roadmap', 'Lộ trình hằng ngày')}</h3>
        {plan.days.map((day) => (
          <details
            key={day.day}
            className="rounded-lg border p-3"
            open={
              day ===
              plan.days.find((d) =>
                d.tasks.some((task) => !completedTasks[task.id]),
              )
            }
          >
            <summary className="cursor-pointer font-medium">
              {L(`Day ${day.day}`, `Ngày ${day.day}`)} · {day.date} · {t(day.title)} ·{' '}
              {day.tasks.filter((task) => completedTasks[task.id]).length}/
              {day.tasks.length}
            </summary>
            <p className="my-2 text-sm text-muted-foreground">{t(day.phase)}</p>
            <div className="mb-3 flex flex-wrap gap-1">
              {day.focusTags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {L(tag, TAG_VI[tag] ?? tag)}
                </Badge>
              ))}
            </div>
            <div className="space-y-3">
              {day.tasks.map((task) => (
                <article key={task.id} className="space-y-2 border-t pt-3">
                  <label className="flex items-start gap-2">
                    <Checkbox
                      checked={!!completedTasks[task.id]}
                      onCheckedChange={() => toggleTask(task.id)}
                    />
                    <span className="text-sm font-medium">
                      {t(task.title)} · {L(`${task.minutes}m`, `${task.minutes} phút`)}
                    </span>
                  </label>
                  <p className="text-sm text-muted-foreground">
                    {t(task.detail)}
                  </p>
                  {task.href && (
                    <TaskLink href={task.href}>
                      {t(task.hrefLabel) || L('Open Task', 'Mở bài tập')}
                    </TaskLink>
                  )}
                </article>
              ))}
            </div>
          </details>
        ))}
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">
          {L('High-Frequency Patterns', 'Mẫu ngữ pháp hay gặp')}
        </h3>
        <RevisionList
          items={plan.highFrequencyPatterns.map((x) => ({
            ...x,
            id: `plan:${x.grammarId}`,
          }))}
          statuses={criticalStatus}
          onStatus={setCriticalStatus}
          title={(x) => {
            const entry = grammarIndex?.[x.grammarId]
            return (
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                {entry ? (
                  <>
                    <span lang="ja" className="font-medium text-foreground">
                      {formatGrammarPattern(entry.pattern, gloss)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {t(entry.meaning)}
                    </span>
                  </>
                ) : (
                  <span aria-hidden="true" className="text-sm text-muted-foreground">
                    …
                  </span>
                )}
                <Badge variant="outline">{x.priority}</Badge>
              </div>
            )
          }}
        >
          {(x) => (
            <>
              <p>{t(x.examTip)}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-xs text-muted-foreground">
                  {x.appearedIn.join(' · ')}
                </p>
                <GrammarRefChip id={x.grammarId} index={grammarIndex} compact />
              </div>
            </>
          )}
        </RevisionList>
      </section>
      {history.length > 0 && (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer">
            {L('Attempt History', 'Lịch sử làm bài')} · {history.length}/50
          </summary>
          <div className="mt-3 space-y-2">
            {[...history].reverse().map((h, i) => (
              <p key={i} className="text-sm">
                {new Date(h.completedAt).toLocaleString()} · {h.examId} ·{' '}
                {h.section} · {h.correct}/{h.total}
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
