export type Theme = 'auto' | 'light' | 'dark'

/** Назви кольорів у тому самому порядку — в i18n. */
export const MARKS = ['#ff8a00', '#e6007e', '#0091ff', '#ffd000']

export interface Settings {
  theme: Theme
  mark: string
}

const KEY = 'settings'
const dark = window.matchMedia('(prefers-color-scheme: dark)')

export function loadSettings(): Settings {
  let s: Partial<Settings> = {}
  try {
    s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    // Пошкоджені налаштування просто замінюємо типовими.
  }
  return {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    mark: s.mark && MARKS.includes(s.mark) ? s.mark : MARKS[0],
  }
}

export function applySettings(s = loadSettings()) {
  const root = document.documentElement
  root.dataset.theme = s.theme === 'dark' || (s.theme === 'auto' && dark.matches) ? 'dark' : 'light'
  root.style.setProperty('--mark', s.mark)
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Без сховища налаштування діють до закриття додатка.
  }
  applySettings(s)
}

dark.addEventListener('change', () => applySettings())
