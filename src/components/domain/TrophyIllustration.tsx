import React from 'react'

export function TrophyIllustration({
  slug,
  className = 'w-16 h-16',
}: {
  slug: string
  className?: string
}) {
  const isGold =
    slug.includes('champions') ||
    slug.includes('libertadores') ||
    slug.includes('world') ||
    slug.includes('serie-a') ||
    slug.includes('premier') ||
    slug.includes('laliga')

  const primary = isGold ? '#facc15' : '#cbd5e1'
  const secondary = isGold ? '#ca8a04' : '#64748b'

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`grad-${slug}`} x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor={primary} />
          <stop offset="1" stopColor={secondary} />
        </linearGradient>
      </defs>
      {/* Alças */}
      <path
        d="M18 16H10C10 26 14 31 20 32"
        stroke={`url(#grad-${slug})`}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M46 16H54C54 26 50 31 44 32"
        stroke={`url(#grad-${slug})`}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Taça */}
      <path
        d="M18 12H46V24C46 33 40 40 32 40C24 40 18 33 18 24V12Z"
        fill={`url(#grad-${slug})`}
      />
      {/* Haste */}
      <rect x="29" y="40" width="6" height="10" fill={secondary} />
      {/* Base */}
      <path d="M20 50H44L46 56H18L20 50Z" fill={`url(#grad-${slug})`} />
      {/* Detalhe central */}
      <circle cx="32" cy="23" r="4" fill="#0f172a" fillOpacity="0.35" />
    </svg>
  )
}
