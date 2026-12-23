import { useEffect, useState } from 'react'

type Mode = 'dark' | 'light'
function initialMode(): Mode {
  try {
    const saved = localStorage.getItem('lab-theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* Fall back to the system preference. */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function useColorMode() {
  const [theme, setTheme] = useState(initialMode)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
  function changeTheme(next: Mode) {
    setTheme(next)
    try { localStorage.setItem('lab-theme', next) } catch { /* Session only. */ }
  }
  return [theme, changeTheme] as const
}
