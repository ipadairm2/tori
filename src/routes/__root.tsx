import { useEffect } from 'react'
import { createRootRoute, Link, Outlet, useNavigate } from '@tanstack/react-router'
import { Header } from '@/components/layout/Header'
import { InteractiveDotGrid } from '@/components/layout/InteractiveDotGrid'
import { MobileBottomBar } from '@/components/layout/MobileBottomBar'
import { StatusBar } from '@/components/layout/StatusBar'
import { L } from '@/lib/lang'
import { ProgressProvider } from '@/lib/progress/context'
import { initSyncOnLoad } from '@/lib/sync/bootstrap'

const G_SHORTCUTS = {
  d: '/dictionary',
  k: '/kanji',
  g: '/grammar',
  q: '/quiz',
  p: '/parser',
  c: '/course',
} as const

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
  const navigate = useNavigate()
  // if Google Drive sync is linked, pull-merge once per app load (silent
  // token only — this never opens a popup; a no-op for everyone else)
  useEffect(() => initSyncOnLoad(), [])

  // lightweight two-key navigation chords (g d, g k, g g, g q, g p, g c)
  useEffect(() => {
    let armed = false
    let timer: number | null = null
    const disarm = () => {
      armed = false
      if (timer !== null) {
        window.clearTimeout(timer)
        timer = null
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('[role="dialog"]'))
      ) {
        return
      }
      const key = e.key.toLowerCase()
      if (armed) {
        disarm()
        if (key in G_SHORTCUTS) {
          e.preventDefault()
          void navigate({ to: G_SHORTCUTS[key as keyof typeof G_SHORTCUTS] })
        }
        return
      }
      if (key === 'g') {
        armed = true
        timer = window.setTimeout(disarm, 800)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      disarm()
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [navigate])

  return (
    <>
      <InteractiveDotGrid />
      <span className="corner-mark corner-mark--tl" aria-hidden="true">+</span>
      <span className="corner-mark corner-mark--tr" aria-hidden="true">+</span>
      <span className="corner-mark corner-mark--bl" aria-hidden="true">+</span>
      <span className="corner-mark corner-mark--br" aria-hidden="true">+</span>
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-4 sm:px-4 sm:py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <StatusBar />
        <MobileBottomBar />
      </div>
    </>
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
