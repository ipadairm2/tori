import { Chip, ChipGroup } from '@/components/ui/chip'
import type { ClassGroup } from '@/lib/conjugation'
import type { WordLevel } from '@/lib/data/types'
import { L } from '@/lib/lang'

/**
 * All chip groups are multi-select; empty = no constraint (everything
 * shows). Clicking a group's label toggles select/deselect-all — the
 * site-wide filter convention.
 */
export interface VerbListFilters {
  levels: WordLevel[]
  groups: ClassGroup[]
  endings: ('ru' | 'other')[]
  trans: ('vt' | 'vi')[]
  common?: boolean
}

const ALL_GROUPS: ClassGroup[] = ['godan', 'ichidan', 'suru', 'kuru']
const ALL_ENDINGS = ['ru', 'other'] as const
const ALL_TRANS = ['vt', 'vi'] as const

function toggleItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

function toggleAll<T>(list: T[], all: readonly T[]): T[] {
  return all.every((x) => list.includes(x)) ? [] : [...all]
}

export function VerbFilters({
  filters,
  onChange,
}: {
  filters: VerbListFilters
  onChange: (next: VerbListFilters) => void
}) {
  const toggleLevel = (level: WordLevel) => {
    const has = filters.levels.includes(level)
    const levels = has
      ? filters.levels.filter((l) => l !== level)
      : [...filters.levels, level].sort((a, b) => b - a)
    if (levels.length === 0) return // never allow zero levels chip-by-chip
    onChange({ ...filters, levels })
  }
  // label click: select/deselect all JLPT levels; Beyond (a heavyweight
  // opt-in download) keeps whatever state it has
  const toggleAllLevels = () => {
    const jlptAll: WordLevel[] = [5, 4, 3, 2, 1]
    const allOn = jlptAll.every((l) => filters.levels.includes(l))
    const beyond: WordLevel[] = filters.levels.includes(0) ? [0] : []
    onChange({ ...filters, levels: allOn ? beyond : [...jlptAll, ...beyond] })
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChipGroup
        label={L('Level', 'Cấp độ')}
        onLabelClick={toggleAllLevels}
        labelTitle={L('select/deselect all JLPT levels', 'chọn/bỏ chọn tất cả cấp độ JLPT')}
      >
        {([5, 4, 3, 2, 1] as const).map((level) => (
          <Chip
            key={level}
            active={filters.levels.includes(level)}
            onClick={() => toggleLevel(level)}
          >
            N{level}
          </Chip>
        ))}
        <Chip
          active={filters.levels.includes(0)}
          onClick={() => toggleLevel(0)}
          title={L('every other JMdict verb, beyond the JLPT lists', 'mọi động từ JMdict khác, ngoài danh sách JLPT')}
        >
          {L('Beyond', 'Mở rộng')}
        </Chip>
      </ChipGroup>
      <ChipGroup
        label={L('Type', 'Loại')}
        onLabelClick={() => onChange({ ...filters, groups: toggleAll(filters.groups, ALL_GROUPS) })}
        labelTitle={L('select/deselect all types', 'chọn/bỏ chọn tất cả loại')}
      >
        {ALL_GROUPS.map((group) => (
          <Chip
            key={group}
            active={filters.groups.includes(group)}
            onClick={() => onChange({ ...filters, groups: toggleItem(filters.groups, group) })}
          >
            {{ godan: 'Godan', ichidan: 'Ichidan', suru: 'する', kuru: '来る' }[group]}
          </Chip>
        ))}
      </ChipGroup>
      <ChipGroup
        label={L('Ends', 'Đuôi')}
        onLabelClick={() =>
          onChange({ ...filters, endings: toggleAll(filters.endings, ALL_ENDINGS) })
        }
        labelTitle={L('select/deselect all endings', 'chọn/bỏ chọn tất cả đuôi')}
      >
        <Chip
          active={filters.endings.includes('ru')}
          onClick={() => onChange({ ...filters, endings: toggleItem(filters.endings, 'ru') })}
        >
          〜る
        </Chip>
        <Chip
          active={filters.endings.includes('other')}
          onClick={() => onChange({ ...filters, endings: toggleItem(filters.endings, 'other') })}
        >
          {L('Other', 'Khác')}
        </Chip>
      </ChipGroup>
      <ChipGroup
        label={L('Trans.', 'Tha/Tự')}
        onLabelClick={() => onChange({ ...filters, trans: toggleAll(filters.trans, ALL_TRANS) })}
        labelTitle={L('select/deselect both transitivities', 'chọn/bỏ chọn cả hai')}
      >
        <Chip
          active={filters.trans.includes('vt')}
          onClick={() => onChange({ ...filters, trans: toggleItem(filters.trans, 'vt') })}
          title={L('transitive', 'tha động từ')}
        >
          {L('VT', 'Tha ĐT')}
        </Chip>
        <Chip
          active={filters.trans.includes('vi')}
          onClick={() => onChange({ ...filters, trans: toggleItem(filters.trans, 'vi') })}
          title={L('intransitive', 'tự động từ')}
        >
          {L('VI', 'Tự ĐT')}
        </Chip>
      </ChipGroup>
      <Chip
        active={filters.common === true}
        onClick={() => onChange({ ...filters, common: filters.common ? undefined : true })}
      >
        {L('Common Only', 'Thông dụng')}
      </Chip>
    </div>
  )
}
