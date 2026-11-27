import { CourseChapters } from '@/components/quiz/CourseChapters'
import { parseChapters } from '@/components/quiz/chapters'
import { loadLastVocabConfig, QUIZ_POS } from '@/components/quiz/vocab-config'
import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { QuizTabs } from '@/components/quiz/QuizTabs'
import { toggleAll, ToggleAllHeading } from '@/components/quiz/ToggleAllHeading'
import { POS_LABELS } from '@/components/vocab/PosBadge'
import type { JlptLevel, VocabPos } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { QUIZ_LENGTHS } from '@/lib/quiz/config'
import {
  ALL_VOCAB_MODES,
  saveLastVocabConfig,
  serializeVocabConfig,
  type VocabQuizConfig,
  type VocabQuizMode,
} from '@/lib/quiz/vocab-config'

export const Route = createFileRoute('/quiz/vocab/')({
  validateSearch: (search: Record<string, unknown>): { chapters?: string } => ({ chapters: parseChapters(search.chapters).join(',') || undefined }),
  component: VocabQuizSetupPage,
})

function toggleItem<T>(list: T[], item: T, min = 1): T[] {
  const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
  return next.length >= min ? next : list
}

function VocabQuizSetupPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const chapters = parseChapters(search.chapters)
  const [config, setConfig] = useState<VocabQuizConfig>(() => {
    const saved = loadLastVocabConfig()
    return chapters.length ? { ...saved, pos: QUIZ_POS } : saved
  })

  const start = () => {
    saveLastVocabConfig(config)
    navigate({ to: '/quiz/vocab/session', search: { ...serializeVocabConfig(config), chapters: chapters.join(',') || undefined } })
  }

  return (
    <div className="max-w-2xl space-y-6">
      <QuizTabs active="/quiz/vocab" />
      <div>
        <h1 className="text-2xl font-semibold">{L('Vocabulary quiz', 'Luyện từ vựng')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Type the reading of a word, pick its meaning, or pick the word for a meaning — depending on the answer mode drawn for each question.',
            'Gõ cách đọc, chọn nghĩa hoặc chọn từ tiếng Nhật tùy theo chế độ trả lời của mỗi câu.',
          )}
        </p>
      </div>

      <CourseChapters chapters={chapters} onChange={(next) => {
        if (next.length && !chapters.length) setConfig({ ...config, pos: QUIZ_POS })
        navigate({ to: '/quiz/vocab', search: { chapters: next.join(',') || undefined }, replace: true })
      }} />

      <section className="space-y-2">
        <ToggleAllHeading
          onClick={() =>
            setConfig({ ...config, levels: toggleAll(config.levels, [5, 4, 3, 2, 1]) })
          }
        >
          {L('JLPT level', 'Cấp độ JLPT')}
        </ToggleAllHeading>
        <ChipGroup label="">
          {([5, 4, 3, 2, 1] as JlptLevel[]).map((level) => (
            <Chip
              key={level}
              active={config.levels.includes(level)}
              onClick={() => setConfig({ ...config, levels: toggleItem(config.levels, level) })}
            >
              N{level}
            </Chip>
          ))}
        </ChipGroup>
      </section>

      <section className="space-y-2">
        <ToggleAllHeading
          onClick={() => setConfig({ ...config, pos: toggleAll(config.pos, QUIZ_POS) })}
        >
          {L('Word type', 'Loại từ')}
        </ToggleAllHeading>
        <ChipGroup label="">
          {QUIZ_POS.map((pos: VocabPos) => (
            <Chip
              key={pos}
              active={config.pos.includes(pos)}
              onClick={() => setConfig({ ...config, pos: toggleItem(config.pos, pos) })}
            >
              {POS_LABELS[pos]}
            </Chip>
          ))}
        </ChipGroup>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Verbs', 'Động từ')}</h2>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={config.verbs}
            onCheckedChange={() => setConfig({ ...config, verbs: !config.verbs })}
          />
          {L(
            'Include verbs in dictionary form (食べる, 飲む…) as questions',
            'Gồm cả động từ ở thể từ điển (食べる, 飲む…) làm câu hỏi',
          )}
        </label>
      </section>

      <section className="space-y-2">
        <ToggleAllHeading
          onClick={() =>
            setConfig({ ...config, modes: toggleAll(config.modes, ALL_VOCAB_MODES) })
          }
        >
          {L('Answer mode', 'Cách trả lời')}
        </ToggleAllHeading>
        <div className="flex flex-col gap-y-2 text-sm">
          {(
            [
              ['input', L('Type the reading (romaji auto-converts to kana)', 'Gõ cách đọc (romaji tự chuyển sang kana)')],
              ['choice', L('Shown the Japanese word — pick the meaning', 'Hiện từ tiếng Nhật, chọn nghĩa')],
              ['choice-ja', L('Shown the meaning — pick the Japanese word', 'Hiện nghĩa, chọn từ tiếng Nhật')],
            ] as [VocabQuizMode, string][]
          ).map(([mode, label]) => (
            <label key={mode} className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={config.modes.includes(mode)}
                onCheckedChange={() =>
                  setConfig({ ...config, modes: toggleItem(config.modes, mode) })
                }
              />
              {label}
            </label>
          ))}
        </div>
        {config.modes.length > 1 && (
          <p className="text-xs text-muted-foreground">
            {L(
              'Multiple selected — the mode is picked at random per question.',
              'Đã chọn nhiều chế độ, mỗi câu sẽ chọn ngẫu nhiên một kiểu.',
            )}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">{L('Questions', 'Số câu')}</h2>
        <ChipGroup label="">
          {QUIZ_LENGTHS.map((n) => (
            <Chip
              key={n}
              active={config.length === n}
              onClick={() => setConfig({ ...config, length: n })}
            >
              {n}
            </Chip>
          ))}
        </ChipGroup>
      </section>

      <Button
        size="lg"
        onClick={start}
        disabled={
          config.pos.length === 0 ||
          (chapters.length === 0 && config.levels.length === 0) ||
          config.modes.length === 0
        }
      >
        {L('Start Quiz', 'Bắt đầu')}
      </Button>
    </div>
  )
}
