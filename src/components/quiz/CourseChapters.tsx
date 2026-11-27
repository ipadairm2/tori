import { Chip, ChipGroup } from '@/components/ui/chip'
import { L } from '@/lib/lang'
import { toggleAll, ToggleAllHeading } from './ToggleAllHeading'

import { COURSE_CHAPTERS } from './chapters'

export function CourseChapters({ chapters, onChange }: { chapters: number[]; onChange: (chapters: number[]) => void }) {
  return (
    <section className="space-y-2">
      <ToggleAllHeading onClick={() => onChange(toggleAll(chapters, COURSE_CHAPTERS))}>
        {L('Course Chapters', 'Bài học giáo trình')}
      </ToggleAllHeading>
      <ChipGroup label="">
        {COURSE_CHAPTERS.map((ch) => (
          <Chip key={ch} active={chapters.includes(ch)} onClick={() => onChange(chapters.includes(ch) ? chapters.filter((n) => n !== ch) : [...chapters, ch])}>
            {ch}
          </Chip>
        ))}
      </ChipGroup>
      {chapters.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {L(
            'Course chapters replace the JLPT level filter.',
            'Chọn bài học sẽ thay cho bộ lọc cấp độ JLPT.',
          )}
        </p>
      )}
    </section>
  )
}
