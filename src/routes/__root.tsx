import { useEffect } from 'react'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { StatusBar } from '@/components/layout/StatusBar'
import { OPEN_PALETTE_EVENT } from '@/components/search/CommandPalette'
import { L } from '@/lib/lang'
import { ProgressProvider } from '@/lib/progress/context'
import { initSyncOnLoad } from '@/lib/sync/bootstrap'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootLayout() {
  return (
    <ProgressProvider>
      <RootShell />
    </ProgressProvider>
  )
}

function RootShell() {
  // if Google Drive sync is linked, pull-merge once per app load (silent
  // token only — this never opens a popup; a no-op for everyone else)
  useEffect(() => initSyncOnLoad(), [])
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-4 sm:px-4 sm:py-6">
        <Outlet />
      </main>
      {/* phones: floating search, same palette as Ctrl+K on desktop */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
        aria-label={L('Search', 'Tìm kiếm')}
        className="fixed right-6 bottom-6 z-40 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform duration-100 active:scale-95 sm:hidden"
      >
        <Search className="size-5" />
      </button>
      <StatusBar />
    </div>
  )
}

function NotFound() {
  return (
    <div className="py-16 text-center">
      <p lang="ja" className="text-4xl">
        見つかりません
      </p>
      <p className="mt-2 text-muted-foreground">
        {L('This page does not exist.', 'Trang này không tồn tại.')}
      </p>
      <Link to="/" className="mt-4 inline-block text-primary underline-offset-2 hover:underline">
        {L('Back home', 'Về trang chủ')}
      </Link>
    </div>
  )
}
