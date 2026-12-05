import { useEffect, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { L } from '@/lib/lang'
import { daysToExam } from '@/lib/tori/exam'
import { useGloss } from '@/lib/tori/gloss'

/** The footer as an instrument status line: where you are, exam countdown, clock, meaning language. */
export function StatusBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const gloss = useGloss()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const days = daysToExam(now)
  return (
    <footer className="border-t bg-background pt-2.5 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:py-2.5">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-4 gap-y-1 pr-[max(1.5rem,env(safe-area-inset-right))] pl-[max(1.5rem,env(safe-area-inset-left))] text-xs text-muted-foreground sm:px-4 lg:px-8">
        <span className="font-semibold text-foreground">
          <span lang="ja">鳥</span> Tori
        </span>
        <span className="min-w-0 max-w-full truncate sm:max-w-48">~{pathname}</span>
        {days !== null && (
          <span className="whitespace-nowrap">{L(`N4 T−${days}`, `N4 còn ${days} ngày`)}</span>
        )}
        <time className="tabular-nums">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
        </time>
        <span>{gloss === 'vi' ? 'VI' : 'EN'}</span>
        <Link to="/about" className="underline-offset-2 hover:underline sm:ml-auto">
          {L('About & Licences', 'Giới thiệu & Bản quyền')}
        </Link>
      </div>
    </footer>
  )
}
