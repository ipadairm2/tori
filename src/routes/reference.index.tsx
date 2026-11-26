import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import { ArrowLeftRight, BookMarked, ChevronRight, Volume2 } from 'lucide-react'
import { GlossToggle } from '@/components/course/GlossToggle'

export const Route = createFileRoute('/reference/')({
  component: ReferenceIndexPage,
})

const REFERENCES: {
  title: string
  ja: string
  to: LinkProps['to']
  description: string
  icon: typeof ArrowLeftRight
}[] = [
  {
    title: 'Transitivity Pairs',
    ja: '自動詞と他動詞',
    to: '/reference/transitivity',
    description:
      'Transitive (を) and intransitive (が) verb pairs grouped by ending patterns, with examples and Chapter 19 てある / ている notes.',
    icon: ArrowLeftRight,
  },
  {
    title: 'Usage & Nuances',
    ja: '使い方',
    to: '/reference/usage',
    description:
      'Near-synonym verbs (wear, play, know, return…), fixed verb-particle collocations, and 〜て auxiliary verbs with common traps.',
    icon: BookMarked,
  },
  {
    title: 'Homophones',
    ja: '同音異義語',
    to: '/reference/homophones',
    description:
      'Same-reading word groups side by side so you can distinguish kanji and meanings at a glance.',
    icon: Volume2,
  },
]

function ReferenceIndexPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Reference</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Focused Japanese usage guides — verb pairs, near-synonyms, particles, and homophones.
          </p>
        </div>
        <GlossToggle />
      </div>

      <ul className="space-y-3">
        {REFERENCES.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.title}>
              <Link
                to={item.to}
                className="flex items-center gap-3 rounded-lg border p-4 transition-colors duration-100 hover:border-primary/50 hover:bg-primary/5"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{item.title}</span>
                    <span lang="ja" className="text-xs text-muted-foreground">
                      {item.ja}
                    </span>
                  </span>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
