import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

/** Translate the old single-screen exam links embedded in the packed content. */
function taskHref(href: string) {
  const url = new URL(href, 'https://tori.local')
  if (url.pathname === '/exams') {
    const tab = url.searchParams.get('tab')
    if (tab === 'papers') {
      const id = url.searchParams.get('exam')
      return id
        ? `/exams/${encodeURIComponent(id)}?section=${encodeURIComponent(url.searchParams.get('section') ?? 'vocab')}`
        : '/exams'
    }
    if (['critical', 'plan', 'audit', 'mistakes'].includes(tab ?? ''))
      return `/exams/${tab}`
  }
  const refs: Record<string, string> = {
    '/transitivity': '/verbs',
    '/verb-forms': '/cheatsheet/verbs',
    '/usage': '/vocab',
    '/homophones': '/vocab',
    '/counters': '/cheatsheet/counters',
    '/reading': '/course',
    '/review': '/exams/mistakes',
  }
  return refs[href] ?? href
}
export function TaskLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <Link
      preload={false}
      to={taskHref(href)}
      className="text-sm underline underline-offset-4"
    >
      {children} →
    </Link>
  )
}
