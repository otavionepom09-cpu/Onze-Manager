'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { TRANSLATIONS, type Locale } from '@/lib/i18n/translations'

interface LocaleContextValue {
  locale: Locale
  setLocale: (next: Locale) => void
  t: (key: string) => string
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'pt-BR',
  setLocale: () => {},
  t: (key) => TRANSLATIONS['pt-BR'][key] || key,
})

const STORAGE_KEY = 'onze_manager_locale'

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('pt-BR')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null
      if (saved === 'pt-BR' || saved === 'en' || saved === 'es') {
        setLocaleState(saved)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const setLocale = (next: Locale) => {
    setLocaleState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
      document.documentElement.lang = next
    } catch {
      // ignore
    }
  }

  const t = (key: string) => TRANSLATIONS[locale]?.[key] || TRANSLATIONS['pt-BR'][key] || key

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
