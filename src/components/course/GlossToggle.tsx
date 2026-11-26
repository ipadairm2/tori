import { SegmentedTab, SegmentedTabs } from '@/components/ui/segmented-tabs'
import { setGloss, useGloss } from '@/lib/tori/gloss'

/** EN / VI switch for course content glosses (persists, syncs across tabs). */
export function GlossToggle() {
  const gloss = useGloss()
  return (
    <SegmentedTabs size="compact" aria-label="Gloss language">
      <SegmentedTab active={gloss === 'en'} onClick={() => setGloss('en')} title="English glosses">
        EN
      </SegmentedTab>
      <SegmentedTab active={gloss === 'vi'} onClick={() => setGloss('vi')} title="Tiếng Việt">
        VI
      </SegmentedTab>
    </SegmentedTabs>
  )
}
