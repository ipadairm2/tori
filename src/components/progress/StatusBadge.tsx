import { L } from '@/lib/lang'
import type { WordStatus } from '@/lib/progress/analytics'
import { cn } from '@/lib/utils'

export const STATUS_LABELS: Record<WordStatus, string> = {
  weak: L('Weak', 'Yếu'),
  learning: L('Learning', 'Đang học'),
  solid: L('Solid', 'Vững'),
  new: L('New', 'Mới'),
}

const STATUS_STYLES: Record<WordStatus, string> = {
  weak: 'border-dashed border-foreground',
  learning: 'border-foreground/40',
  solid: 'bg-foreground text-background',
  new: 'bg-muted text-muted-foreground',
}

export function StatusBadge({ status }: { status: WordStatus }) {
  return (
    <span
      className={cn(
        'inline-block rounded border border-transparent px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}
