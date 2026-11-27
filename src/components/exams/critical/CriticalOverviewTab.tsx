import type {
  CriticalPillar,
  CriticalRevisionData,
} from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { useExamStore } from '@/lib/exams/store'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { TaskLink } from '../TaskLink'

export function CriticalOverviewTab({
  data,
  onJump,
}: {
  data: CriticalRevisionData
  onJump: (tab: CriticalPillar, sub: string) => void
}) {
  const t = useT(),
    { completedTasks, toggleTask } = useExamStore((s) => s)
  const tasks = data.sprintDays.flatMap((d) => d.tasks)
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="font-semibold">{L('Blind Spots', 'Điểm mù')}</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {data.blindSpotAlerts.map((a) => (
            <article key={a.id} className="space-y-2 rounded-lg border p-3">
              <Badge variant="outline">{a.countLabel}</Badge>
              <h4 className="font-medium">{t(a.title)}</h4>
              <p className="text-sm text-muted-foreground">{t(a.summary)}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onJump(a.pillar, a.subView)}
              >
                {L('Open & Drill', 'Mở & luyện')}
              </Button>
            </article>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">{L('December 2026 Rotation Radar', 'Radar xoay vòng tháng 12/2026')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.rotationRadar.map((a) => (
            <article key={a.id} className="space-y-2 rounded-lg border p-3">
              <Badge variant="outline">
                {a.priority === 'hot'
                  ? L('Every-Sitting Hot', 'Ra mọi kỳ')
                  : L('Overdue Rotation', 'Lâu chưa ra')}
              </Badge>
              <h4 className="font-medium">{t(a.title)}</h4>
              <p lang="ja">{a.targetJa}</p>
              <p className="text-sm text-muted-foreground">{t(a.rationale)}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onJump(a.pillar, a.subView)}
              >
                {L('Open & Drill', 'Mở & luyện')}
              </Button>
            </article>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">
          {L('Sprint Days', 'Chặng nước rút')} · {tasks.filter((x) => completedTasks[x.id]).length}/
          {tasks.length}
        </h3>
        {data.sprintDays.map((day) => (
          <details
            key={day.day}
            className="rounded-lg border p-3"
            open={
              day ===
              data.sprintDays.find((d) =>
                d.tasks.some((x) => !completedTasks[x.id]),
              )
            }
          >
            <summary className="cursor-pointer font-medium">
              {day.dateLabel} · {t(day.label)} ·{' '}
              {day.tasks.filter((x) => completedTasks[x.id]).length}/
              {day.tasks.length}
            </summary>
            <p className="my-3 text-sm text-muted-foreground">{t(day.focus)}</p>
            <div className="space-y-3">
              {day.tasks.map((task) => (
                <div key={task.id} className="space-y-2 border-t pt-3">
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
                  {task.jumpPillar && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onJump(task.jumpPillar!, task.jumpSub ?? '')
                      }
                    >
                      {L('Open Revision', 'Mở phần ôn')}
                    </Button>
                  )}
                  {task.href && (
                    <TaskLink href={task.href}>
                      {t(task.hrefLabel) || L('Open Task', 'Mở bài tập')}
                    </TaskLink>
                  )}
                </div>
              ))}
            </div>
          </details>
        ))}
      </section>
      <details className="rounded-lg border p-3">
        <summary className="cursor-pointer font-medium">
          {L('Exam Morning Checklist', 'Danh sách sáng ngày thi')}
        </summary>
        <div className="mt-3 space-y-3">
          {data.examMorningChecklist.map((item) => (
            <div key={item.id}>
              <label className="flex items-start gap-2">
                <Checkbox
                  checked={!!completedTasks[item.id]}
                  onCheckedChange={() => toggleTask(item.id)}
                />
                <span className="font-medium">{t(item.title)}</span>
              </label>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(item.detail)}
              </p>
            </div>
          ))}
        </div>
      </details>
    </div>
  )
}
