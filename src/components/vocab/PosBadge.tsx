import { Badge } from '@/components/ui/badge'
import type { VocabPos } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'

export const POS_LABELS: Record<VocabPos, string> = {
  noun: L('Noun', 'Danh từ'),
  'adj-i': L('い-adj', 'Tính từ い'),
  'adj-na': L('な-adj', 'Tính từ な'),
  adverb: L('Adverb', 'Trạng từ'),
  expression: L('Expression', 'Cụm từ'),
  interjection: L('Interjection', 'Thán từ'),
  pronoun: L('Pronoun', 'Đại từ'),
  particle: L('Particle', 'Trợ từ'),
  conjunction: L('Conjunction', 'Liên từ'),
  counter: L('Counter', 'Lượng từ'),
  prefix: L('Prefix', 'Tiền tố'),
  suffix: L('Suffix', 'Hậu tố'),
  verb: L('Verb (archaic)', 'Động từ (cổ)'),
  other: L('Other', 'Khác'),
}

export function PosBadge({ pos, className }: { pos: VocabPos; className?: string }) {
  return (
    <Badge variant="outline" className={cn('px-1.5 font-normal text-muted-foreground', className)}>
      {POS_LABELS[pos]}
    </Badge>
  )
}
