import { createFileRoute } from '@tanstack/react-router'
import { N4CramView, type CramTab } from '@/components/cheatsheet/N4CramView'
import { BackButton } from '@/components/layout/BackButton'
import { L } from '@/lib/lang'

const VALID_TABS = new Set<string>(['grammar', 'kanji', 'vocab', 'katakana', 'survival'])

interface N4CramSearch {
  tab?: CramTab
  q?: string
}

export const Route = createFileRoute('/cheatsheet/n4-cram')({
  validateSearch: (search: Record<string, unknown>): N4CramSearch => {
    const out: N4CramSearch = {}
    const tab = String(search.tab ?? '')
    if (VALID_TABS.has(tab)) out.tab = tab as CramTab
    const q = search.q !== undefined && search.q !== null ? String(search.q) : ''
    if (q) out.q = q
    return out
  },
  component: N4CramPage,
})

function N4CramPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab: CramTab = search.tab ?? 'grammar'
  const query = search.q ?? ''

  return (
    <div className="min-w-0 space-y-5">
      <header className="space-y-1.5">
        <BackButton fallback="/cheatsheet" label={L('Cheatsheet', 'Tóm tắt')} />
        <h1 className="text-2xl font-semibold">
          {L('JLPT N4 One-Day Cram Sheet', 'Ôn tập cấp tốc JLPT N4 trong 1 ngày')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {L(
            'All 189 N4 grammar patterns, 166 kanji with sample sentences, N4 verbs & vocabulary, Katakana loanwords with source words, plus Keigo, transitivity pairs, and an exam-morning checklist.',
            'Trọn bộ 189 mẫu ngữ pháp N4, 166 Kanji kèm Hán Việt & câu ví dụ, từ vựng & động từ N4, bảng Katakana kèm từ gốc nước ngoài, cùng Kính ngữ, cặp tự-tha động từ và danh sách sáng ngày thi.',
          )}
        </p>
      </header>

      <N4CramView
        tab={tab}
        query={query}
        onTabChange={(nextTab) => {
          void navigate({
            replace: true,
            search: (prev) => ({
              ...prev,
              tab: nextTab === 'grammar' ? undefined : nextTab,
            }),
          })
        }}
        onQueryChange={(nextQ) => {
          void navigate({
            replace: true,
            search: (prev) => ({
              ...prev,
              q: nextQ || undefined,
            }),
          })
        }}
      />
    </div>
  )
}
