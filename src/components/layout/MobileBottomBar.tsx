import { Link, type LinkProps } from '@tanstack/react-router'
import {
  BookOpen,
  BookOpenText,
  ClipboardCheck,
  Home,
  Search,
  type LucideIcon,
} from 'lucide-react'
import { OPEN_PALETTE_EVENT } from '@/components/search/CommandPalette'
import { L } from '@/lib/lang'

interface DockLink {
  to: LinkProps['to']
  label: string
  icon: LucideIcon
  exact?: boolean
}

const LEFT_LINKS: DockLink[] = [
  { to: '/', label: L('Home', 'Trang chủ'), icon: Home, exact: true },
  { to: '/course', label: L('Course', 'Giáo trình'), icon: BookOpen },
]

const RIGHT_LINKS: DockLink[] = [
  { to: '/dictionary', label: L('Dictionary', 'Từ điển'), icon: BookOpenText },
  { to: '/exams', label: L('Exams', 'Đề thi'), icon: ClipboardCheck },
]

const cellClass =
  'group relative flex min-h-13 min-w-0 flex-col items-center justify-center px-0.5 py-1.5 text-muted-foreground transition-colors duration-100 hover:text-foreground active:bg-secondary'

function DockItem({ to, label, icon: Icon, exact }: DockLink) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: exact ?? false }}
      className={cellClass}
      activeProps={{
        className: 'bg-foreground !text-background hover:!text-background active:!bg-foreground/90',
      }}
    >
      <span className="flex max-w-full flex-col items-center gap-1 transition-transform duration-100 ease-snap motion-safe:group-active:scale-95">
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className="max-w-full truncate text-[10px] leading-none tracking-wider uppercase">
          {label}
        </span>
      </span>
    </Link>
  )
}

/**
 * Fixed 5-column monochrome bottom dock on phones (replaces the old floating
 * search FAB). Labels stay fixed at 10px so xxlarge root font-size scaling
 * never overflows the 5-column grid at 390 px, with full iOS safe-area insets.
 */
export function MobileBottomBar() {
  return (
    <nav
      data-mobile-dock
      aria-label={L('Primary Navigation', 'Điều hướng chính')}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:hidden"
    >
      <div className="grid grid-cols-5 divide-x divide-border/60">
        {LEFT_LINKS.map((item) => (
          <DockItem key={item.to} {...item} />
        ))}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          aria-label={L('Search', 'Tìm kiếm')}
          className={cellClass}
        >
          <span className="flex max-w-full flex-col items-center gap-1 transition-transform duration-100 ease-snap motion-safe:group-active:scale-95">
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="max-w-full truncate text-[10px] leading-none tracking-wider uppercase">
              {L('Search', 'Tìm kiếm')}
            </span>
          </span>
        </button>
        {RIGHT_LINKS.map((item) => (
          <DockItem key={item.to} {...item} />
        ))}
      </div>
    </nav>
  )
}
