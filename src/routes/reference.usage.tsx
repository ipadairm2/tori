import { createFileRoute } from '@tanstack/react-router'
import { UsageView, type UsageData } from '@/components/reference/UsageView'
import { toriJson } from '@/lib/tori/loader'

export const Route = createFileRoute('/reference/usage')({
  loader: () => toriJson<UsageData>('ref/usage.json.gz'),
  component: ReferenceUsagePage,
})

function ReferenceUsagePage() {
  const data = Route.useLoaderData()
  return <UsageView data={data} />
}
