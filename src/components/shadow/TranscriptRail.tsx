import { memo, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sentence } from '@/components/shadow/Sentence'
import type { ParsedSegment, ParsedWord } from '@/lib/data/parse-sentence'
import type { Cue } from '@/lib/shadow/types'
import { L, LANG } from '@/lib/lang'
import { cn } from '@/lib/utils'

export function timestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// memoized: a change of active line re-renders two rows, not the whole ruby-heavy list
const Row = memo(function Row({
  index,
  cue,
  segments,
  active,
  onSeek,
  onSelect,
}: {
  index: number
  cue: Cue
  segments?: ParsedSegment[]
  active: boolean
  onSeek: (index: number) => void
  onSelect: (word: ParsedWord) => void
}) {
  return (
    <li
      data-row={index}
      aria-current={active ? 'true' : undefined}
      // content-visibility: the browser skips layout of off-screen rows, no windowing library
      className={cn(
        'flex gap-2 border-b px-2 py-2 [content-visibility:auto] [contain-intrinsic-size:auto_5rem]',
        active && 'bg-secondary',
      )}
    >
      <button
        type="button"
        onClick={() => onSeek(index)}
        aria-label={L(`Play from ${timestamp(cue.start)}`, `Phát từ ${timestamp(cue.start)}`)}
        className="shrink-0 self-start pt-1 text-xs text-muted-foreground tabular-nums underline-offset-2 hover:underline"
      >
        {timestamp(cue.start)}
      </button>
      <div className="min-w-0 break-words">
        <p lang="ja" className="leading-loose">
          <Sentence text={cue.text} segments={segments} onSelect={onSelect} />
        </p>
        {cue[LANG] && (
          <p lang={LANG} data-vi className="text-sm text-muted-foreground">
            {cue[LANG]}
          </p>
        )}
      </div>
    </li>
  )
})

export function TranscriptRail({
  cues,
  segments,
  active,
  follow,
  onFollow,
  onSeek,
  onSelect,
}: {
  cues: Cue[]
  segments?: ParsedSegment[][]
  active: number
  follow: boolean
  onFollow: (follow: boolean) => void
  onSeek: (index: number) => void
  onSelect: (word: ParsedWord) => void
}) {
  const list = useRef<HTMLOListElement>(null)
  const [query, setQuery] = useState('')
  const q = query.normalize('NFKC').toLowerCase().trim()

  useEffect(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>(`[data-row="${active}"]`)
    // scrollTop, not scrollIntoView: that would also scroll the page
    if (follow && box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [active, follow])

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={L('Search Transcript', 'Tìm trong lời thoại')}
          aria-label={L('Search Transcript', 'Tìm trong lời thoại')}
          className="h-8 min-w-0 flex-1 border bg-transparent px-2 text-sm"
        />
        {!follow && (
          <Button size="sm" variant="outline" onClick={() => onFollow(true)}>
            {L('Follow Playback', 'Theo dõi phát')}
          </Button>
        )}
      </div>
      <ol
        ref={list}
        onWheel={() => onFollow(false)}
        onTouchMove={() => onFollow(false)}
        className="relative h-[55vh] overflow-y-auto border lg:h-[75vh]"
      >
        {cues.map((cue, i) =>
          q && !`${cue.text} ${cue[LANG] ?? ''}`.normalize('NFKC').toLowerCase().includes(q) ? null : (
            <Row
              key={i}
              index={i}
              cue={cue}
              segments={segments?.[i]}
              active={i === active}
              onSeek={onSeek}
              onSelect={onSelect}
            />
          ),
        )}
      </ol>
    </div>
  )
}
