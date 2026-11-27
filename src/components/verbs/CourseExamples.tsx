import { useEffect, useState } from 'react'
import type { ExampleSentence, WordBase } from '@/lib/data/types'
import { L } from '@/lib/lang'
import { loadCourseExamples } from '@/lib/tori/loader'
import { ExampleSentences } from './ExampleSentences'

/** The course's own sentences for a dictionary word, beside (not instead of) mono's. */
export function CourseExamples({ word }: { word: Pick<WordBase, 'id' | 'vi' | 'ch' | 'minna'> }) {
  const [loaded, setLoaded] = useState<{ id: string; examples: ExampleSentence[] }>()
  // only course words have any: don't fetch a shard for the other 230k
  const fromCourse = Boolean(word.vi || word.ch || word.minna)
  useEffect(() => {
    if (!fromCourse) return
    let live = true
    loadCourseExamples(word.id)
      .then((examples) => live && setLoaded({ id: word.id, examples }))
      .catch(() => {}) // offline without this shard: the page just has no extra section
    return () => {
      live = false
    }
  }, [word.id, fromCourse])
  if (loaded?.id !== word.id || loaded.examples.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{L('Course Examples', 'Ví dụ trong giáo trình')}</h2>
      <ExampleSentences examples={loaded.examples} />
    </section>
  )
}
