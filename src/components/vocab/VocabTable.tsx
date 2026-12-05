import { useWordGloss } from '@/components/verbs/word-gloss'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { EntityPreview } from '@/components/preview/EntityPreview'
import { Button } from '@/components/ui/button'
import { Furigana } from '@/components/verbs/Furigana'
import { LevelBadge } from '@/components/verbs/VerbBadges'
import { L } from '@/lib/lang'
import { rowClickGuard } from '@/lib/row-click'
import type { VocabEntry } from '@/lib/data/types'
import { PosBadge } from './PosBadge'

// kept small: every keystroke re-renders the visible rows (ruby is expensive)
const PAGE = 100

export function VocabTable({ words }: { words: VocabEntry[] }) {
  const meaning = useWordGloss()
  const navigate = useNavigate()
  const [visible, setVisible] = useState(PAGE)
  // new result set → back to one page, so old Show More clicks don't linger
  useEffect(() => setVisible(PAGE), [words])

  if (words.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
        {L(
          'No words match — try widening the level filter or changing the search.',
          'Không có từ nào khớp. Thử mở rộng cấp độ hoặc đổi từ khóa.',
        )}
      </div>
    )
  }

  const shown = words.slice(0, visible)
  return (
    <div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="sticky top-12 z-10 border-b bg-background text-left text-xs text-muted-foreground">
            <th className="py-1.5 pr-2 font-medium">{L('Word', 'Từ')}</th>
            <th className="hidden py-1.5 pr-2 font-medium sm:table-cell">{L('Reading', 'Cách đọc')}</th>
            <th className="py-1.5 pr-2 font-medium">{L('Meaning', 'Nghĩa')}</th>
            <th className="hidden py-1.5 pr-2 font-medium md:table-cell">{L('Type', 'Loại')}</th>
            <th className="py-1.5 pr-2 font-medium">{L('Level', 'Cấp độ')}</th>
            <th className="py-1.5 font-medium" title={L('common word', 'từ thông dụng')}>
              <span className="sr-only">{L('Common', 'Thông dụng')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((word) => (
            <tr
              key={word.id}
              className="group cursor-pointer border-b border-border/60 hover:bg-muted/50"
              onClick={(e) => {
                if (rowClickGuard(e)) return
                navigate({ to: '/vocab/$wordId', params: { wordId: word.id } })
              }}
            >
              <td className="py-0 pr-2">
                <EntityPreview
                  target={{
                    kind: 'vocab',
                    id: word.id,
                    prefill: word.jlpt !== 0 || word.senses.length > 0 ? word : undefined,
                  }}
                >
                  <Link
                    to="/vocab/$wordId"
                    params={{ wordId: word.id }}
                    className="flex items-center py-1.5 text-base leading-snug"
                  >
                    <Furigana segments={word.furigana} />
                  </Link>
                </EntityPreview>
              </td>
              <td lang="ja" className="hidden py-1.5 pr-2 text-muted-foreground sm:table-cell">
                {word.kana}
              </td>
              <td className="max-w-0 truncate py-1.5 pr-2 text-muted-foreground" style={{ width: '45%' }}>
                {meaning(word)}
              </td>
              <td className="hidden whitespace-nowrap py-1.5 pr-2 md:table-cell">
                <PosBadge pos={word.pos} />
              </td>
              <td className="py-1.5 pr-2">
                <LevelBadge level={word.jlpt} />
              </td>
              <td className="w-4 py-1.5">
                {word.common && (
                  <span
                    className="block size-1.5 rounded-full bg-primary/60"
                    title={L('common word', 'từ thông dụng')}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between py-3 text-xs text-muted-foreground">
        <span>
          {L(
            `${Math.min(visible, words.length)} of ${words.length} words`,
            `${Math.min(visible, words.length)} / ${words.length} từ`,
          )}
        </span>
        {words.length > visible && (
          <Button variant="outline" size="sm" onClick={() => setVisible((v) => v + PAGE)}>
            {L('Show More', 'Xem thêm')}
          </Button>
        )}
      </div>
    </div>
  )
}
