import { useState } from 'react'
import { Link, type LinkProps } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { GlossToggle } from '@/components/course/GlossToggle'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'

const ITEMS: {
  to: LinkProps['to']
  label: string
  exact?: boolean
  section?: string
  sectionNum?: string
}[] = [
  { to: '/', label: L('Home', 'Trang chủ'), exact: true },
  { to: '/course', label: L('Course', 'Giáo trình'), section: L('Essentials', 'Cơ bản'), sectionNum: '01' },
  { to: '/reading', label: L('Reading', 'Đọc hiểu') },
  { to: '/exams', label: L('Exams', 'Đề thi') },
  { to: '/dictionary', label: L('Dictionary', 'Từ điển') },
  { to: '/kanji', label: 'Kanji' },
  { to: '/verbs', label: L('Verb Vocabulary', 'Từ vựng động từ'), section: L('Language', 'Ngôn ngữ'), sectionNum: '02' },
  { to: '/vocab', label: L('Non-Verb Vocabulary', 'Từ vựng khác') },
  { to: '/vocab/antonyms', label: L('Antonyms', 'Từ trái nghĩa') },
  { to: '/grammar', label: L('Grammar Points', 'Ngữ pháp') },
  { to: '/names', label: L('Proper Names', 'Tên riêng') },
  { to: '/reference', label: L('Reference', 'Tra cứu') },
  { to: '/cheatsheet', label: L('Cheatsheet', 'Tóm tắt') },
  { to: '/resources', label: L('Resources', 'Tài liệu') },
  { to: '/parser', label: L('Sentence Parser', 'Phân tích câu'), section: L('Tools', 'Công cụ'), sectionNum: '03' },
  { to: '/shadow', label: L('Shadowing', 'Luyện nói đuổi') },
  { to: '/quiz', label: L('Quiz', 'Luyện tập') },
  { to: '/progress', label: L('Progress', 'Tiến độ') },
  { to: '/settings', label: L('Settings', 'Cài đặt') },
]

/** Burger-triggered side drawer; phones only (the button is sm:hidden). */
export function MobileNav() {
  const [open, setOpen] = useState(false)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className="shrink-0 sm:hidden" aria-label={L('Open Menu', 'Mở menu')}>
          <Menu className="size-5" />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 duration-150 data-[state=closed]:duration-100 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 sm:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col border-r bg-background pr-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] duration-150 ease-snap outline-none data-[state=closed]:duration-100 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left sm:hidden"
        >
          <DialogPrimitive.Title className="sr-only">{L('Navigation', 'Điều hướng')}</DialogPrimitive.Title>
          <div className="mb-2 flex shrink-0 items-center justify-between border-b border-border/60 pb-3 pl-2">
            <span className="flex items-baseline gap-1.5 font-semibold">
              <span lang="ja" className="text-primary">
                鳥
              </span>
              <span className="text-sm text-muted-foreground">tori</span>
            </span>
            <span className="ml-auto mr-1">
              <GlossToggle />
            </span>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label={L('Close Menu', 'Đóng menu')}>
                <X className="size-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <nav className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pb-4 text-sm">
            {ITEMS.map((item) => (
              <span key={item.to} className="contents">
                {item.section && (
                  // deliberately tiny and faint — a group caption, not a link
                  <span className="mt-5 mb-1.5 flex items-center gap-1.5 border-b border-border/60 px-2.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground/65 uppercase select-none">
                    {item.sectionNum && <span className="opacity-75">[{item.sectionNum}]</span>}
                    <span>{item.section}</span>
                  </span>
                )}
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.exact ?? false }}
                  onClick={() => setOpen(false)}
                  className="flex min-h-10 items-center justify-between border-l-2 border-transparent px-2.5 py-2 text-muted-foreground transition-colors duration-100 hover:text-foreground active:bg-secondary"
                  activeProps={{ className: '!border-l-foreground bg-secondary font-medium !text-foreground' }}
                >
                  <span className="truncate">{item.label}</span>
                </Link>
              </span>
            ))}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
