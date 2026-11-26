import { startTransition, useEffect, useState, type ReactNode } from 'react'
import { normalizeQuery } from '@/lib/data/search'
import { SEARCH_DEBOUNCE_MS } from '@/components/verbs/SearchBox'
import { useT } from '@/lib/tori/gloss'
import { Button } from '@/components/ui/button'
import { Chip, ChipGroup } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'

export type ItemStatus = 'known' | 'review'
type StatusFilter = ItemStatus | 'unmarked'
const normalizeExamSearch = (s: string) =>
  normalizeQuery(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

export function StatusActions({
  id,
  status,
  onStatus,
}: {
  id: string
  status?: ItemStatus
  onStatus: (id: string, status: ItemStatus | null) => void
}) {
  const t = useT()
  return (
    <div className="flex flex-wrap gap-1">
      {(['known', 'review'] as const).map((s) => (
        <Chip
          key={s}
          active={status === s}
          onClick={() => onStatus(id, status === s ? null : s)}
        >
          {t(
            s === 'known'
              ? { en: 'Known', vi: 'Đã Chắc' }
              : { en: 'Review', vi: 'Cần Ôn' },
          )}
        </Chip>
      ))}
    </div>
  )
}

export function RevisionList<T extends { id: string }>({
  items,
  statuses,
  onStatus,
  title,
  children,
}: {
  items: T[]
  statuses: Record<string, ItemStatus>
  onStatus: (id: string, status: ItemStatus | null) => void
  title: (item: T) => ReactNode
  children: (item: T) => ReactNode
}) {
  const t = useT()
  const [input, setInput] = useState(''),
    [query, setQuery] = useState('')
  const [filters, setFilters] = useState<StatusFilter[]>([])
  const [recall, setRecall] = useState(true),
    [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [page, setPage] = useState(1)
  useEffect(() => {
    const id = window.setTimeout(
      () =>
        startTransition(() => {
          setQuery(normalizeExamSearch(input))
          setPage(1)
        }),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(id)
  }, [input])
  const filtered = items.filter(
    (item) =>
      (!filters.length || filters.includes(statuses[item.id] ?? 'unmarked')) &&
      (!query || normalizeExamSearch(JSON.stringify(item)).includes(query)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / 36)),
    current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * 36, current * 36)
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          aria-label="Search Revision"
          placeholder="Search Japanese, English, Vietnamese…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="min-w-0 flex-1 basis-60"
        />
        <Button
          variant="outline"
          size="sm"
          aria-pressed={recall}
          onClick={() => setRecall((v) => !v)}
        >
          {recall ? 'Active Recall: Hidden' : 'Browse: All Shown'}
        </Button>
        {recall && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setRevealed((prev) => ({
                ...prev,
                ...Object.fromEntries(visible.map((i) => [i.id, true])),
              }))
            }
          >
            Reveal Page
          </Button>
        )}
      </div>
      <ChipGroup
        label="Status"
        onLabelClick={() => {
          setFilters(filters.length ? [] : ['known', 'review', 'unmarked'])
          setPage(1)
        }}
      >
        {(['known', 'review', 'unmarked'] as const).map((s) => (
          <Chip
            key={s}
            active={filters.includes(s)}
            onClick={() => {
              setFilters((prev) =>
                prev.includes(s) ? prev.filter((f) => f !== s) : [...prev, s],
              )
              setPage(1)
            }}
          >
            {s === 'known' ? 'Known' : s === 'review' ? 'Review' : 'Unchecked'}
          </Chip>
        ))}
      </ChipGroup>
      <p className="text-xs text-muted-foreground">
        {filtered.length} {t({ en: 'items', vi: 'mục' })} ·{' '}
        {items.filter((x) => statuses[x.id] === 'known').length} Known ·{' '}
        {items.filter((x) => statuses[x.id] === 'review').length} Review
      </p>
      {visible.map((item) => (
        <article
          key={item.id}
          className="min-w-0 space-y-3 rounded-lg border p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{title(item)}</div>
            <StatusActions
              id={item.id}
              status={statuses[item.id]}
              onStatus={onStatus}
            />
          </div>
          {recall && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={!!revealed[item.id]}
              onClick={() =>
                setRevealed((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
              }
            >
              {revealed[item.id] ? 'Hide' : 'Reveal'}
            </Button>
          )}
          {(!recall || revealed[item.id]) && (
            <div className="space-y-2 text-sm">{children(item)}</div>
          )}
        </article>
      ))}
      {!filtered.length && (
        <p className="text-sm text-muted-foreground">No Matching Items.</p>
      )}
      {pages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            size="sm"
            variant="outline"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          <span className="text-sm">
            {current}/{pages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
