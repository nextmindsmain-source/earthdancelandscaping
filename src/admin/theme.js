import { useCallback, useEffect, useState } from 'react'

// Settings kept in this browser only.
const read = (key, fallback) => localStorage.getItem(key) ?? fallback

export function useStored(key, fallback) {
  const [value, setValue] = useState(() => read(key, fallback))
  const set = useCallback((next) => { localStorage.setItem(key, next); setValue(next) }, [key])
  return [value, set]
}

export const TEXT_SIZES = { s: '15px', m: '16px', l: '17px', xl: '18px' }
export const ACCENTS = { olive: ['Olive', '#b7c23c'], sage: ['Sage', '#8fc7a4'], sand: ['Sand', '#d9c27a'], clay: ['Clay', '#e2a07a'] }

/** Everything on Settings > Appearance. Applied to the page only while the admin is open. */
export function useAppearance() {
  const [theme, setTheme] = useTheme()
  const [motionPref, setMotionPref] = useStored('admin-motion', 'full')
  const [textSize, setTextSize] = useStored('admin-text', 'm')
  const [accent, setAccent] = useStored('admin-accent', 'olive')
  const [heading, setHeading] = useStored('admin-heading', 'serif')
  useEffect(() => {
    const root = document.documentElement
    root.style.fontSize = TEXT_SIZES[textSize] ?? ''
    root.dataset.adminAccent = accent
    root.dataset.adminHeading = heading
    return () => { root.style.fontSize = ''; delete root.dataset.adminAccent; delete root.dataset.adminHeading }
  }, [textSize, accent, heading])
  return { theme, setTheme, motionPref, setMotionPref, textSize, setTextSize, accent, setAccent, heading, setHeading }
}

/** 'light' | 'dark' | 'system'. The attribute is removed when the admin is left, so the website never changes. */
export function useTheme() {
  const [theme, setTheme] = useStored('admin-theme', 'dark')
  useEffect(() => {
    const prefers = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const light = theme === 'light' || (theme === 'system' && prefers.matches)
      document.documentElement.dataset.adminTheme = light ? 'light' : 'dark'
    }
    apply()
    prefers.addEventListener('change', apply)
    return () => { prefers.removeEventListener('change', apply); delete document.documentElement.dataset.adminTheme }
  }, [theme])
  return [theme, setTheme]
}
