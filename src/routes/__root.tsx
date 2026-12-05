import { useEffect } from 'react'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { Header } from '@/components/layout/Header'
import { InteractiveDotGrid } from '@/components/layout/InteractiveDotGrid'
import { MobileBottomBar } from '@/components/layout/MobileBottomBar'
import { StatusBar } from '@/components/layout/StatusBar'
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
    <>
      <InteractiveDotGrid />
      <div className="relative z-10 flex min-h-dvh flex-col">
        <Header />
        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-4 sm:px-4 sm:py-6">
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
