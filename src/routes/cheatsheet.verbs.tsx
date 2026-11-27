import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { VerbCheatsheet } from '@/components/home/VerbCheatsheet'
import { L } from '@/lib/lang'

export const Route = createFileRoute('/cheatsheet/verbs')({
  component: VerbCheatsheetPage,
})

function VerbCheatsheetPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/cheatsheet"
          className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> {L('Cheatsheet', 'Tóm tắt')}
        </Link>
        <h1 className="text-2xl font-semibold">
          {L('Japanese Verb Summary', 'Tóm tắt động từ tiếng Nhật')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {L(
            'Learn the three verb types once, then come back to skim whenever a conjugation feels shaky.',
            'Nắm vững ba nhóm động từ một lần rồi quay lại xem nhanh bất cứ khi nào thấy chưa chắc cách chia.',
          )}
        </p>
      </div>

      <VerbCheatsheet />
    </div>
  )
}
