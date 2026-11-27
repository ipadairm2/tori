import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { setGloss, useGloss } from '@/lib/tori/gloss'

/** EN / VI switch for the whole app (persists; changing it reloads the page). */
export function GlossToggle() {
  const gloss = useGloss()
  return (
    <SegmentedTabs size="compact" aria-label="Language / Ngôn ngữ">
      <SegmentedTab active={gloss === 'en'} onClick={() => setGloss('en')} title="English">
        EN
      </SegmentedTab>
      <SegmentedTab active={gloss === 'vi'} onClick={() => setGloss('vi')} title="Tiếng Việt">
        VI
      </SegmentedTab>
    </SegmentedTabs>
  )
}
