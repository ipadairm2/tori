import { createFileRoute } from '@tanstack/react-router'
import { HomophonesView } from '@/components/reference/HomophonesView'
import { toriJson } from '@/lib/tori/loader'
import type { HomophoneGroup } from '@/lib/tori/types'

export const Route = createFileRoute('/reference/homophones')({
  loader: () => toriJson<HomophoneGroup[]>('ref/homophones.json.gz'),
  component: ReferenceHomophonesPage,
})

function ReferenceHomophonesPage() {
  const groups = Route.useLoaderData()
  return <HomophonesView groups={groups} />
}
