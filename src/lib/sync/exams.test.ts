import { describe, expect, it } from 'vitest'
import { emptyProgress } from '@/lib/progress/store'
import { clearExams } from '@/lib/exams/data'
import { merge3 } from './merge3'
import { validateRemote } from './remote'

const attempt = (id: string | undefined, completedAt: number) => ({
  id, examId: 'paper', section: 'vocab' as const,
  correct: 1, total: 1, byFormat: {}, completedAt,
})

describe('exam Drive reconciliation', () => {
  it('accepts legacy Drive documents and unions attempts by id or legacy timestamp', () => {
    expect(validateRemote('{"version":1,"verbs":{},"sessions":[]}').exams.history).toEqual([])
    const base = emptyProgress(), local = emptyProgress(), remote = emptyProgress()
    local.exams.history = [attempt(undefined, 1), attempt('device-a', 2)]
    remote.exams.history = [attempt(undefined, 1), attempt('device-b', 2)]
    const merged = merge3(base, local, remote)
    expect(merged.exams.history).toHaveLength(3)
    expect(merge3(merged, merged, merged)).toEqual(merged)
    expect(validateRemote(JSON.stringify(merged))).toEqual(merged)
  })

  it('keeps independent section state and the latest statuses, including clears', () => {
    const base = emptyProgress(), local = emptyProgress(), remote = emptyProgress()
    const section = { answers: { q: 1 }, flagged: {}, submitted: false, elapsedSeconds: 5 }
    local.exams.attempts['a:vocab'] = section
    remote.exams.attempts['b:reading'] = section
    local.exams.criticalStatus = { same: 'known', local: 'review', cleared: 'known' }
    local.exams.updates = { 'criticalStatus:same': 20, 'criticalStatus:local': 10, 'criticalStatus:cleared': 5 }
    remote.exams.criticalStatus = { same: 'review', remote: 'known' }
    remote.exams.updates = { 'criticalStatus:same': 30, 'criticalStatus:remote': 10, 'criticalStatus:cleared': 40 }
    const merged = merge3(base, local, remote)
    expect(Object.keys(merged.exams.attempts)).toEqual(['a:vocab', 'b:reading'])
    expect(merged.exams.criticalStatus).toEqual({ same: 'review', local: 'review', remote: 'known' })
    expect(merge3(base, remote, local).exams).toEqual(merged.exams)
    expect(merge3(merged, local, merged).exams.criticalStatus.cleared).toBeUndefined()
  })

  it('merges the mistake notebook by update time and preserves removals', () => {
    const base = emptyProgress(), local = emptyProgress(), remote = emptyProgress()
    const mistake = { examId: 'paper', section: 'vocab' as const, questionId: 'q', format: 'context' as const, wrongCount: 1, correctStreak: 0, updatedAt: 10 }
    local.exams.mistakes = { q: mistake, other: mistake }
    remote.exams.mistakes = { q: { ...mistake, bookmarked: true, updatedAt: 20 } }
    remote.exams.updates['mistakes:other'] = 30
    const merged = merge3(base, local, remote)
    expect(merged.exams.mistakes.q.bookmarked).toBe(true)
    expect(merged.exams.mistakes.other).toBeUndefined()
  })

  it('does not truncate history when two devices each have fifty attempts', () => {
    const local = emptyProgress(), remote = emptyProgress()
    local.exams.history = Array.from({ length: 50 }, (_, i) => attempt('a' + i, i))
    remote.exams.history = Array.from({ length: 50 }, (_, i) => attempt('b' + i, i))
    expect(merge3(emptyProgress(), local, remote).exams.history).toHaveLength(100)
  })

  it('uses the latest timestamp for the same attempt id', () => {
    const local = emptyProgress(), remote = emptyProgress()
    local.exams.history = [attempt('same', 10)]
    remote.exams.history = [{ ...attempt('same', 20), correct: 0 }]
    expect(merge3(emptyProgress(), local, remote).exams.history).toEqual(remote.exams.history)
  })

  it('keeps a newer status even when only the remote document is stale', () => {
    const local = emptyProgress(), remote = emptyProgress()
    local.exams.criticalStatus.item = 'known'
    local.exams.updates['criticalStatus:item'] = 20
    remote.exams.criticalStatus.item = 'review'
    remote.exams.updates['criticalStatus:item'] = 10
    expect(merge3(local, local, remote).exams.criticalStatus.item).toBe('known')
  })

  it('propagates an explicit reset without resurrecting old exams, and keeps later work', () => {
    const base = emptyProgress(), remote = emptyProgress()
    base.exams.history = [attempt('old', 1)]
    base.exams.criticalStatus.item = 'known'
    base.exams.updates['criticalStatus:item'] = 1
    remote.exams = structuredClone(base.exams)
    const local = { ...emptyProgress(), exams: clearExams(base.exams) }
    const resetAt = local.exams.updates.reset
    remote.exams.history.push(attempt('new', resetAt + 1))
    expect(merge3(base, local, remote).exams.history.map((h) => h.id)).toEqual(['new'])
    expect(merge3(base, local, remote).exams.criticalStatus).toEqual({})
  })
})
