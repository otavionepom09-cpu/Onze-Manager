'use client'

import { LOCALE_LABELS, type Locale } from '@/lib/i18n/translations'
import { useLocale } from './LocaleProvider'
import { Globe } from 'lucide-react'

const LOCALES: Locale[] = ['pt-BR', 'en', 'es']

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useLocale()

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5 text-[11px]"
      role="group"
      aria-label="Selecionar idioma"
    >
      {!compact && <Globe className="h-3.5 w-3.5 text-muted-foreground ml-1.5 mr-0.5" />}
      {LOCALES.map((code) => {
        const active = locale === code
        const meta = LOCALE_LABELS[code]
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLocale(code)}
            title={meta.name}
            className={`px-2 py-1 rounded-md font-bold transition-all ${
              active
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {meta.short}
          </button>
        )
      })}
    </div>
  )
}
