import { useState } from 'react'
import type { ExamQuestionVisual } from '@/lib/tori/exam-types'
import { L } from '@/lib/lang'
import { useT } from '@/lib/tori/gloss'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { ListeningDiagram } from './ListeningDiagrams'

export function ListeningVisual({
  visual,
  selectedIndex,
  answerIndex,
  revealed,
  onSelectChoice,
}: {
  visual: ExamQuestionVisual
  selectedIndex?: number
  answerIndex?: number
  revealed?: boolean
  onSelectChoice?: (index: number) => void
}) {
  const t = useT()
  const [zoom, setZoom] = useState(false)
  const surface = (
    <div className="relative overflow-hidden rounded-md border bg-white text-neutral-950">
      {visual.diagramId ? (
        <ListeningDiagram
          diagramId={visual.diagramId}
          selectedIndex={selectedIndex}
          answerIndex={answerIndex}
          revealed={revealed}
          onSelectIndex={onSelectChoice}
        />
      ) : visual.imageSrc ? (
        <>
          <img
            src={visual.imageSrc}
            alt={t(visual.alt)}
            loading="lazy"
            className="block h-auto w-full"
          />
          {visual.layout === 'quad' && (
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
              {[0, 1, 2, 3].map((i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!onSelectChoice}
                  onClick={() => onSelectChoice?.(i)}
                  aria-label={L(`Choice ${i + 1}`, `Lựa chọn ${i + 1}`)}
                  aria-pressed={selectedIndex === i}
                  className={`p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-[-4px] ${selectedIndex === i || (revealed && answerIndex === i) ? 'ring-2 ring-inset ring-neutral-900 bg-neutral-900/10' : ''}`}
                >
                  <span className="rounded border bg-white px-2 py-1 text-sm">
                    {i + 1}
                    {revealed && answerIndex === i
                      ? ' ✓'
                      : revealed && selectedIndex === i
                        ? ' ✕'
                        : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
  return (
    <div className="max-w-xl space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {t({ en: 'Exam-Sheet Illustration', vi: 'Tranh Minh Họa Đề Nghe' })}
        </span>
        <Button size="sm" variant="outline" onClick={() => setZoom(true)}>
          {L('Zoom', 'Phóng to')}
        </Button>
      </div>
      {surface}
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle>{L('Listening Illustration', 'Hình minh họa bài nghe')}</DialogTitle>
          <DialogDescription>{t(visual.alt)}</DialogDescription>
          {surface}
        </DialogContent>
      </Dialog>
    </div>
  )
}
