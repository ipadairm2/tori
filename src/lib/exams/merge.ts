import { emptyExams, type ExamData } from './data'

/** Union attempts; reconcile mutable fields by their last edit, including deletions. */
export function mergeExams(
  local = emptyExams(),
  remote = emptyExams(),
): ExamData {
  const out = emptyExams()
  const time = (data: ExamData, group: string, id: string) =>
    Math.max(data.updates.reset ?? 0, data.updates[group + ':' + id] ??
      (group === 'mistakes' ? data.mistakes[id]?.updatedAt :
        group === 'attempts' ? data.attempts[id]?.lastScore?.submittedAt : 0) ?? 0)
  for (const group of ['attempts', 'mistakes', 'completedTasks', 'auditStatus', 'criticalStatus'] as const) {
    const ids = new Set([
      ...Object.keys(local[group]), ...Object.keys(remote[group]),
      ...Object.keys(local.updates).filter((k) => k.startsWith(group + ':')).map((k) => k.slice(group.length + 1)),
      ...Object.keys(remote.updates).filter((k) => k.startsWith(group + ':')).map((k) => k.slice(group.length + 1)),
    ])
    for (const id of ids) {
      const l = time(local, group, id)
      const r = time(remote, group, id)
      const localValue = local[group][id]
      const remoteValue = remote[group][id]
      const winner = l > r ? local : r > l ? remote :
        (JSON.stringify(localValue) ?? '') > (JSON.stringify(remoteValue) ?? '') ? local : remote
      const value = winner[group][id]
      if (value !== undefined) Object.defineProperty(out[group], id, { value, enumerable: true, configurable: true, writable: true })
      if (l || r) out.updates[group + ':' + id] = Math.max(l, r)
    }
  }
  const history = new Map<string, ExamData['history'][number]>()
  for (const h of [...local.history, ...remote.history]) {
    const key = h.id ?? `${h.examId}:${h.section}:${h.completedAt}`
    const previous = history.get(key)
    if (!previous || h.completedAt > previous.completedAt ||
      (h.completedAt === previous.completedAt && JSON.stringify(h) > JSON.stringify(previous))) {
      history.set(key, h)
    }
  }
  const reset = Math.max(local.updates.reset ?? 0, remote.updates.reset ?? 0)
  if (reset) out.updates.reset = reset
  out.history = [...history.values()].filter((h) => !reset || h.completedAt > reset).sort((a, b) => a.completedAt - b.completedAt || (a.id ?? '').localeCompare(b.id ?? ''))
  const l = local.updates.showFurigana ?? local.updates.reset ?? 0
  const r = remote.updates.showFurigana ?? remote.updates.reset ?? 0
  out.showFurigana = l > r ? local.showFurigana : r > l ? remote.showFurigana : local.showFurigana && remote.showFurigana
  if (l || r) out.updates.showFurigana = Math.max(l, r)
  return out
}
