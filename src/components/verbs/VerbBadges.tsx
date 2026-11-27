import { Badge } from '@/components/ui/badge'
import { classGroup, type VerbClass } from '@/lib/conjugation'
import type { VerbEntry, WordLevel } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'

const LEVEL_STYLES: Record<WordLevel, string> = {
  5: 'bg-muted text-foreground',
  4: 'bg-muted text-foreground',
  3: 'bg-muted text-foreground',
  2: 'bg-muted text-foreground',
  1: 'bg-muted text-foreground',
  0: 'bg-muted text-muted-foreground',
}

export function LevelBadge({ level, className }: { level: WordLevel; className?: string }) {
  return (
    <Badge
      variant="secondary"
      className={cn('px-1.5 font-medium', LEVEL_STYLES[level], className)}
      title={level === 0 ? L('beyond the JLPT lists', 'ngoài danh sách JLPT') : undefined}
    >
      {level === 0 ? L('Beyond', 'Mở rộng') : `N${level}`}
    </Badge>
  )
}

const GROUP_LABELS: Record<ReturnType<typeof classGroup>, string> = {
  godan: 'Godan',
  ichidan: 'Ichidan',
  suru: 'する',
  kuru: '来る',
}

export function ClassBadge({ cls, className }: { cls: VerbClass; className?: string }) {
  return (
    <Badge variant="outline" className={cn('px-1.5 font-normal text-muted-foreground', className)}>
      {GROUP_LABELS[classGroup(cls)]}
    </Badge>
  )
}

export function TransBadge({
  trans,
  className,
}: {
  trans: VerbEntry['transitivity']
  className?: string
}) {
  if (!trans) return null
  return (
    <Badge
      variant="outline"
      className={cn('px-1.5 font-normal text-muted-foreground', className)}
      title={
        trans === 'both'
          ? L('transitive & intransitive', 'tha & tự động từ')
          : trans === 'vt'
            ? L('transitive', 'tha động từ')
            : L('intransitive', 'tự động từ')
      }
    >
      {trans === 'both'
        ? L('VT·VI', 'Tha·Tự')
        : L(trans.toUpperCase(), trans === 'vt' ? 'Tha ĐT' : 'Tự ĐT')}
    </Badge>
  )
}
