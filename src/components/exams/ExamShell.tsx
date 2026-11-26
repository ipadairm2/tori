import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { BackButton } from '@/components/layout/BackButton'
import { GlossToggle } from '@/components/course/GlossToggle'
import { LevelBadge } from '@/components/verbs/VerbBadges'

export function ExamShell({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="min-w-0 space-y-5 break-words">
      <BackButton fallback="/exams" label="Exams" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">
          {title} <LevelBadge level={4} />
        </h1>
        <GlossToggle />
      </div>
      <nav
        aria-label="Exam Preparation"
        className="flex flex-wrap gap-x-4 gap-y-2 border-b pb-3 text-sm"
      >
        <Link preload={false} to="/exams" className="hover:underline">
          Papers
        </Link>
        <Link
          preload={false}
          to="/exams/critical"
          search={{ tab: 'overview', sub: '' }}
          className="hover:underline"
        >
          Critical Revision
        </Link>
        <Link preload={false} to="/exams/plan" className="hover:underline">
          Study Plan
        </Link>
        <Link
          preload={false}
          to="/exams/audit"
          search={{ section: 'vocab' }}
          className="hover:underline"
        >
          07/2026 Audit
        </Link>
        <Link
          preload={false}
          to="/exams/mistakes"
          search={{ section: '' }}
          className="hover:underline"
        >
          Mistake Notebook
        </Link>
      </nav>
      {children}
    </div>
  )
}
