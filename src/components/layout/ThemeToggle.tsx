import { useEffect, useState } from 'react'
import { Moon, Sun, SunMoon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { L } from '@/lib/lang'
import { getTheme, setTheme, watchSystemTheme, type Theme } from '@/lib/theme'

const ORDER: Theme[] = ['system', 'light', 'dark']

const THEME_LABELS: Record<Theme, string> = {
  system: L('system', 'hệ thống'),
  light: L('light', 'sáng'),
  dark: L('dark', 'tối'),
}

const ICONS = {
  system: SunMoon,
  light: Sun,
  dark: Moon,
} as const

export function ThemeToggle() {
  const [theme, setThemeState] = useState<Theme>(() => getTheme())

  useEffect(() => watchSystemTheme(), [])

  const cycle = () => {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]
    setTheme(next)
    setThemeState(next)
  }

  const Icon = ICONS[theme]
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={cycle}
      title={L(`Theme: ${theme}`, `Giao diện: ${THEME_LABELS[theme]}`)}
      aria-label={L(
        `Theme: ${theme}. Click to change.`,
        `Giao diện: ${THEME_LABELS[theme]}. Nhấn để đổi.`,
      )}
    >
      <Icon className="size-4" />
    </Button>
  )
}
