import { useEffect, useRef, useState } from 'react'
import { Link, useCanGoBack, useRouter, useRouterState, type LinkProps } from '@tanstack/react-router'
import { ChevronDown, ChevronLeft, Settings } from 'lucide-react'
import { GlossToggle } from '@/components/course/GlossToggle'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CommandPalette } from '@/components/search/CommandPalette'
import { L } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { MobileNav } from './MobileNav'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { to: '/', label: L('Home', 'Trang chủ'), exact: true },
  { to: '/course', label: L('Course', 'Giáo trình') },
  { to: '/reading', label: L('Reading', 'Đọc hiểu') },
  { to: '/exams', label: L('Exams', 'Đề thi') },
  { to: '/dictionary', label: L('Dictionary', 'Từ điển') },
  { to: '/kanji', label: 'Kanji' },
] as const

interface MenuEntry {
  to: LinkProps['to']
  label: string
  description: string
}

/** Grouped nav dropdowns (Linear-style: name above, value line bold below). */
const LANGUAGE_ITEMS: MenuEntry[] = [
  { to: '/verbs', label: L('Verb Vocabulary', 'Từ vựng động từ'), description: L('Every conjugation of every JLPT verb', 'Các thể chia của mọi động từ JLPT') },
  { to: '/vocab', label: L('Non-Verb Vocabulary', 'Từ vựng khác'), description: L('Nouns, adjectives, adverbs, and more', 'Danh từ, tính từ, trạng từ và nhiều loại khác') },
  { to: '/vocab/antonyms', label: L('Antonyms', 'Từ trái nghĩa'), description: L('Adjectives learned in opposite pairs', 'Học tính từ theo cặp trái nghĩa') },
  { to: '/grammar', label: L('Grammar Points', 'Ngữ pháp'), description: L('Every JLPT grammar pattern explained', 'Giải thích các mẫu ngữ pháp JLPT') },
  { to: '/names', label: L('Proper Names', 'Tên riêng'), description: L('Search 743k names and places', 'Tìm 743k tên người và địa danh') },
  { to: '/reference', label: L('Reference', 'Tra cứu'), description: L('Transitivity pairs, usage, homophones', 'Cặp tha/tự động từ, cách dùng, từ đồng âm') },
  { to: '/cheatsheet', label: L('Cheatsheet', 'Tóm tắt'), description: L('Skimmable summaries for quick recall', 'Bảng tóm tắt ngắn gọn để nhớ nhanh') },
  { to: '/resources', label: L('Resources', 'Tài liệu'), description: L('Hand-picked sites for learning Japanese', 'Các trang web chọn lọc để học tiếng Nhật') },
]

const TOOLS_ITEMS: MenuEntry[] = [
  { to: '/parser', label: L('Sentence Parser', 'Phân tích câu'), description: L('Break down and translate a sentence', 'Tách từ và dịch câu tiếng Nhật') },
  { to: '/shadow', label: L('Shadowing', 'Luyện nói đuổi'), description: L('Repeat videos line by line', 'Nhắc lại video theo từng câu') },
  { to: '/quiz', label: L('Quiz', 'Luyện tập'), description: L('Practice conjugations and vocabulary', 'Luyện chia động từ và từ vựng') },
  { to: '/progress', label: L('Progress', 'Tiến độ'), description: L('Streaks, accuracy, and weak spots', 'Chuỗi ngày, độ chính xác và điểm yếu') },
]

const linkClass =
  'rounded-md px-2.5 py-1.5 text-muted-foreground transition-colors duration-100 hover:text-foreground'
const activeClass = 'bg-secondary !text-foreground'

function NavLink({ to, label, exact }: { to: string; label: string; exact?: boolean }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: exact ?? false }}
      className={linkClass}
      activeProps={{ className: activeClass }}
    >
      {label}
    </Link>
  )
}

function NavDropdown({
  label,
  items,
  activePrefixes,
}: {
  label: string
  items: MenuEntry[]
  activePrefixes: string[]
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const active = activePrefixes.some((p) => pathname.startsWith(p))

  // Linear-style hover behavior: open on trigger hover, close shortly after
  // the pointer leaves both the trigger and the panel (the delay bridges the
  // 4px gap between them). modal={false} so pointer events outside keep
  // working — that's what lets "mouse moved away" close it.
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = window.setTimeout(() => setOpen(false), 200)
  }
  const openNow = () => {
    cancelClose()
    setOpen(true)
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(linkClass, 'group flex items-center gap-0.5', active && activeClass)}
        onMouseEnter={openNow}
        onMouseLeave={scheduleClose}
      >
        {label}
        <ChevronDown className="size-3 transition-transform duration-100 ease-snap group-data-[state=open]:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="grid w-[27rem] grid-cols-2 gap-1 bg-popover p-1.5 duration-140 data-[state=closed]:duration-100"
        onMouseEnter={openNow}
        onMouseLeave={scheduleClose}
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.to}
            asChild
            className="cursor-pointer items-start p-0 focus:bg-transparent"
          >
            <Link
              to={item.to}
              className="fx flex h-full w-full flex-col gap-0.5 border border-border/60 bg-popover p-2.5 transition-[border-color,color] duration-100 focus:border-foreground focus:bg-popover"
            >
              <span className="text-sm font-medium">{item.label}</span>
              <span className="text-xs leading-snug text-balance text-muted-foreground">
                {item.description}
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function DesktopHudClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <time
      dateTime={now.toISOString()}
      className="ml-1 hidden items-center border-l border-border/60 pl-2.5 font-mono text-xs tabular-nums text-muted-foreground xl:inline-flex"
    >
      {now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })}
    </time>
  )
}

export function Header() {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const showMobileBack = canGoBack && pathname !== '/'

  return (
    <header className="sticky top-0 z-40 border-b bg-background/88 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-12 max-w-[1360px] items-center gap-1 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] sm:px-4 lg:px-8">
        <MobileNav />
        {showMobileBack && (
          <Button
            variant="ghost"
            size="icon"
            className="size-9 shrink-0 sm:hidden"
            onClick={() => router.history.back()}
            aria-label={L('Go Back', 'Quay lại')}
            title={L('Go Back', 'Quay lại')}
          >
            <ChevronLeft className="size-4" />
          </Button>
        )}
        <Link
          to="/"
          className="mr-1 flex items-baseline gap-1.5 font-semibold whitespace-nowrap sm:mr-2"
        >
          <span lang="ja" className="text-primary">
            鳥
          </span>
          <span className="text-sm text-muted-foreground">tori</span>
        </Link>
        {/* phones use the burger drawer instead. min-w-0 + overflow-x-auto:
            when the row is tight (mid-size viewports, larger font-size
            settings) the nav scrolls in place instead of forcing the whole
            page wider — the header's intrinsic width used to overflow
            640–720px viewports even at the default size */}
        <nav className="hidden min-w-0 items-center gap-0.5 overflow-x-auto text-sm whitespace-nowrap [scrollbar-width:none] sm:flex">
          {NAV.map((item) => (
            <NavLink key={item.to} {...item} />
          ))}
          <NavDropdown
            label={L('Language', 'Ngôn ngữ')}
            items={LANGUAGE_ITEMS}
            activePrefixes={['/verbs', '/vocab', '/grammar', '/names', '/reference', '/cheatsheet', '/resources']}
          />
          <NavDropdown
            label={L('Tools', 'Công cụ')}
            items={TOOLS_ITEMS}
            activePrefixes={['/parser', '/shadow', '/quiz', '/progress']}
          />
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          <CommandPalette />
          {/* phones: the switch sits in the menu drawer; the header row has no room for it */}
          <span className="hidden sm:contents">
            <GlossToggle />
          </span>
          <ThemeToggle />
          <Button variant="ghost" size="icon" asChild title={L('Settings', 'Cài đặt')} aria-label={L('Settings', 'Cài đặt')}>
            <Link to="/settings" activeProps={{ className: 'bg-secondary' }}>
              <Settings className="size-4" />
            </Link>
          </Button>
          <DesktopHudClock />
        </div>
      </div>
    </header>
  )
}
