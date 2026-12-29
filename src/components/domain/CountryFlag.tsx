'use client'

/**
 * Bandeiras vetoriais nítidas (100% offline, nunca viram "BR" ou bandeira preta no Windows).
 */
export function CountryFlag({ code, className = 'w-12 h-8' }: { code?: string | null; className?: string }) {
  const c = (code || '').toUpperCase()

  if (c === 'BRA' || c === 'BR') {
    return (
      <svg viewBox="0 0 60 40" className={`rounded-md shadow-md ring-1 ring-white/15 shrink-0 ${className}`} aria-label="Brasil">
        <rect width="60" height="40" fill="#009c3b" />
        <polygon points="30,4 54,20 30,36 6,20" fill="#ffdf00" />
        <circle cx="30" cy="20" r="9" fill="#002776" />
        <path d="M21.5,18.2 Q30,14.5 38.5,20.8" fill="none" stroke="#ffffff" strokeWidth="1.8" />
      </svg>
    )
  }

  if (c === 'ESP' || c === 'ES') {
    return (
      <svg viewBox="0 0 60 40" className={`rounded-md shadow-md ring-1 ring-white/15 shrink-0 ${className}`} aria-label="Espanha">
        <rect width="60" height="40" fill="#aa151b" />
        <rect y="10" width="60" height="20" fill="#f1bf00" />
        <rect x="14" y="14" width="8" height="12" rx="2" fill="#aa151b" stroke="#7c1015" strokeWidth="0.8" />
        <rect x="16" y="16" width="4" height="8" rx="1" fill="#f1bf00" />
      </svg>
    )
  }

  if (c === 'ENG' || c === 'GB' || c === 'GB-ENG') {
    return (
      <svg viewBox="0 0 60 40" className={`rounded-md shadow-md ring-1 ring-white/15 shrink-0 ${className}`} aria-label="Inglaterra">
        <rect width="60" height="40" fill="#ffffff" />
        <rect x="25" y="0" width="10" height="40" fill="#ce1124" />
        <rect x="0" y="15" width="60" height="10" fill="#ce1124" />
      </svg>
    )
  }

  return (
    <div className={`rounded-md bg-slate-800 border border-white/15 flex items-center justify-center text-xs font-black text-white ${className}`}>
      {c.slice(0, 3) || '🌍'}
    </div>
  )
}
