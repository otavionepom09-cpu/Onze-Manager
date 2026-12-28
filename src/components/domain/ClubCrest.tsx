import React from 'react'

const CREST_PALETTES: [string, string][] = [
  ['#dc2626', '#111827'], // Rubro-negro
  ['#16a34a', '#ffffff'], // Alviverde
  ['#2563eb', '#ffffff'], // Azul e branco
  ['#111827', '#ffffff'], // Alvinegro
  ['#7c3aed', '#f8fafc'], // Roxo e branco
  ['#ea580c', '#18181b'], // Laranja e preto
  ['#ca8a04', '#1e293b'], // Ouro e marinho
  ['#0891b2', '#f8fafc'], // Ciano e branco
  ['#be123c', '#f8fafc'], // Carmim e branco
  ['#15803d', '#facc15'], // Verde e ouro
  ['#1d4ed8', '#ef4444'], // Azul e vermelho
  ['#334155', '#38bdf8'], // Ardósia e celeste
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

export function ClubCrest({
  name,
  shortName,
  primaryColor,
  secondaryColor,
  size = 36,
  className = '',
}: {
  name: string
  shortName?: string | null
  primaryColor?: string | null
  secondaryColor?: string | null
  size?: number
  className?: string
}) {
  const hash = hashString(name || 'Club')
  const [fallbackPrimary, fallbackSecondary] = CREST_PALETTES[hash % CREST_PALETTES.length]
  const primary = primaryColor || fallbackPrimary
  const secondary = secondaryColor || fallbackSecondary
  const pattern = hash % 3 // 0: vertical stripes, 1: half/half, 2: diagonal sash
  const label = (shortName || name.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'CLB')
    .toUpperCase()
    .slice(0, 3)
  const clipId = `crest-clip-${hash}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-sm ${className}`}
      aria-label={`Escudo ${name}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M10 8H54V30C54 45 43 54 32 58C21 54 10 45 10 30V8Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="8" y="6" width="48" height="54" fill={primary} />
        {pattern === 0 && (
          <>
            <rect x="20" y="6" width="8" height="54" fill={secondary} fillOpacity="0.9" />
            <rect x="36" y="6" width="8" height="54" fill={secondary} fillOpacity="0.9" />
          </>
        )}
        {pattern === 1 && (
          <rect x="32" y="6" width="24" height="54" fill={secondary} fillOpacity="0.9" />
        )}
        {pattern === 2 && (
          <path d="M6 48L48 6H58L16 58H6V48Z" fill={secondary} fillOpacity="0.9" />
        )}
        {/* Faixa central para legibilidade da sigla */}
        <rect x="8" y="23" width="48" height="18" fill="#090d16" fillOpacity="0.78" />
      </g>

      {/* Borda do escudo */}
      <path
        d="M10 8H54V30C54 45 43 54 32 58C21 54 10 45 10 30V8Z"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="2.5"
      />

      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="13"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.8"
      >
        {label}
      </text>
    </svg>
  )
}
