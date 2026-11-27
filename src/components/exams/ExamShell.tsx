import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { L } from '@/lib/lang'
import { BackButton } from '@/components/layout/BackButton'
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
      <BackButton fallback="/exams" label={L('Exams', 'Đề thi')} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">
          {title} <LevelBadge level={4} />
        </h1>
      </div>
      <nav
        aria-label={L('Exam Preparation', 'Ôn thi JLPT')}
        className="flex flex-wrap gap-x-4 gap-y-2 border-b pb-3 text-sm"
      >
        <Link preload={false} to="/exams" className="hover:underline">
          {L('Papers', 'Đề thi')}
        </Link>
        <Link
          preload={false}
          to="/exams/critical"
          search={{ tab: 'overview', sub: '' }}
          className="hover:underline"
        >
          {L('Critical Revision', 'Ôn trọng tâm')}
        </Link>
        <Link preload={false} to="/exams/plan" className="hover:underline">
          {L('Study Plan', 'Lộ trình học')}
        </Link>
        <Link
          preload={false}
          to="/exams/audit"
          search={{ section: 'vocab' }}
          className="hover:underline"
        >
          {L('07/2026 Audit', 'Rà soát 07/2026')}
        </Link>
        <Link
          preload={false}
          to="/exams/mistakes"
          search={{ section: '' }}
          className="hover:underline"
        >
          {L('Mistake Notebook', 'Sổ lỗi sai')}
        </Link>
      </nav>
      {children}
    </div>
  )
}
