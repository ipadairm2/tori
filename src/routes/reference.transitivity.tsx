import { createFileRoute } from '@tanstack/react-router'
import { TransitivityView, type TransitivityData } from '@/components/reference/TransitivityView'
import { toriJson } from '@/lib/tori/loader'

export const Route = createFileRoute('/reference/transitivity')({
  loader: () => toriJson<TransitivityData>('ref/transitivity.json.gz'),
  component: ReferenceTransitivityPage,
})

function ReferenceTransitivityPage() {
  const data = Route.useLoaderData()
  return <TransitivityView data={data} />
}
