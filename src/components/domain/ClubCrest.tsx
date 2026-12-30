'use client'

import React, { useEffect, useState } from 'react'
import { CLUB_CREST_URLS } from '@/lib/constants/clubCrestUrls'

export type CrestShape = 'shield' | 'circle' | 'classic' | 'diamond'
export type CrestPattern =
  | 'vertical_stripes'
  | 'horizontal_hoops'
  | 'diagonal_sash'
  | 'tricolor_band'
  | 'halves'
  | 'solid'
  | 'canton_stripes'

export type CustomCrestConfig =
  | { type: 'IMAGE'; dataUrl: string }
  | {
      type: 'SVG'
      primary: string
      secondary: string
      accent?: string
      shape: CrestShape
      pattern: CrestPattern
      short?: string
    }

export const CUSTOM_CRESTS_STORAGE_KEY = 'onze_custom_club_crests_v1'

export function saveCustomClubCrest(clubName: string, config: CustomCrestConfig | null) {
  if (typeof window === 'undefined') return
  const key = clubName.trim().toLowerCase()
  if (!key) return
  try {
    const raw = window.localStorage.getItem(CUSTOM_CRESTS_STORAGE_KEY)
    const map: Record<string, CustomCrestConfig> = raw ? JSON.parse(raw) : {}
    if (config === null) {
      delete map[key]
    } else {
      map[key] = config
    }
    window.localStorage.setItem(CUSTOM_CRESTS_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage quota / private mode errors
  }
}

export function getCustomClubCrest(clubName: string): CustomCrestConfig | null {
  if (typeof window === 'undefined') return null
  const key = clubName.trim().toLowerCase()
  if (!key) return null
  try {
    const raw = window.localStorage.getItem(CUSTOM_CRESTS_STORAGE_KEY)
    if (!raw) return null
    const map: Record<string, CustomCrestConfig> = JSON.parse(raw)
    return map[key] || null
  } catch {
    return null
  }
}

interface ClubIdentity {
  primary: string
  secondary: string
  accent?: string
  shape: CrestShape
  pattern: CrestPattern
  stars?: number
  short?: string
}

/**
 * Identidades visuais heráldicas inspiradas nas cores e padrões icônicos
 * dos principais clubes do Brasil, Espanha e Inglaterra (SVGs originais,
 * sem dependência de imagens externas).
 */
const CLUB_IDENTITIES: Record<string, ClubIdentity> = {
  // BRASIL — SÉRIE A & TRADICIONAIS
  flamengo: { primary: '#c8102e', secondary: '#111111', accent: '#ffffff', shape: 'shield', pattern: 'horizontal_hoops', short: 'CRF' },
  palmeiras: { primary: '#006437', secondary: '#ffffff', accent: '#facc15', shape: 'circle', pattern: 'solid', stars: 1, short: 'SEP' },
  corinthians: { primary: '#111111', secondary: '#ffffff', accent: '#dc2626', shape: 'circle', pattern: 'solid', short: 'SCCP' },
  'são paulo': { primary: '#ffffff', secondary: '#dc2626', accent: '#111111', shape: 'classic', pattern: 'tricolor_band', stars: 3, short: 'SPFC' },
  santos: { primary: '#ffffff', secondary: '#111111', accent: '#facc15', shape: 'shield', pattern: 'halves', stars: 2, short: 'SFC' },
  vasco: { primary: '#111111', secondary: '#ffffff', accent: '#dc2626', shape: 'shield', pattern: 'diagonal_sash', short: 'CRVG' },
  botafogo: { primary: '#111111', secondary: '#ffffff', accent: '#ffffff', shape: 'shield', pattern: 'vertical_stripes', stars: 1, short: 'BFR' },
  fluminense: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shape: 'classic', pattern: 'tricolor_band', short: 'FFC' },
  cruzeiro: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#ffffff', shape: 'circle', pattern: 'solid', stars: 5, short: 'CEC' },
  'atlético mineiro': { primary: '#111111', secondary: '#ffffff', accent: '#facc15', shape: 'shield', pattern: 'vertical_stripes', stars: 1, short: 'CAM' },
  grêmio: { primary: '#0284c7', secondary: '#111111', accent: '#ffffff', shape: 'circle', pattern: 'tricolor_band', stars: 3, short: 'GFPA' },
  internacional: { primary: '#dc2626', secondary: '#ffffff', accent: '#ffffff', shape: 'circle', pattern: 'solid', short: 'SCI' },
  bahia: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shape: 'circle', pattern: 'tricolor_band', stars: 2, short: 'ECB' },
  vitória: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shape: 'shield', pattern: 'horizontal_hoops', short: 'ECV' },
  'athletico paranaense': { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shape: 'shield', pattern: 'diagonal_sash', short: 'CAP' },
  coritiba: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shape: 'circle', pattern: 'solid', stars: 1, short: 'CFC' },
  'sport recife': { primary: '#dc2626', secondary: '#111111', accent: '#facc15', shape: 'shield', pattern: 'horizontal_hoops', stars: 1, short: 'SCR' },
  fortaleza: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shape: 'classic', pattern: 'tricolor_band', short: 'FEC' },
  'red bull bragantino': { primary: '#ffffff', secondary: '#dc2626', accent: '#facc15', shape: 'shield', pattern: 'halves', short: 'RBB' },
  ceará: { primary: '#111111', secondary: '#ffffff', accent: '#ffffff', shape: 'shield', pattern: 'vertical_stripes', short: 'CSC' },
  goiás: { primary: '#15803d', secondary: '#ffffff', accent: '#ffffff', shape: 'circle', pattern: 'solid', short: 'GEC' },
  'américa mineiro': { primary: '#15803d', secondary: '#111111', accent: '#ffffff', shape: 'shield', pattern: 'vertical_stripes', short: 'AFC' },
  criciúma: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shape: 'shield', pattern: 'horizontal_hoops', short: 'CEC' },
  juventude: { primary: '#16a34a', secondary: '#ffffff', accent: '#ffffff', shape: 'circle', pattern: 'vertical_stripes', short: 'ECJ' },
  cuiabá: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shape: 'shield', pattern: 'halves', short: 'CUI' },

  // ESPANHA — LALIGA
  'real madrid': { primary: '#ffffff', secondary: '#facc15', accent: '#2563eb', shape: 'circle', pattern: 'diagonal_sash', stars: 1, short: 'RMA' },
  barcelona: { primary: '#1d4ed8', secondary: '#b91c1c', accent: '#facc15', shape: 'classic', pattern: 'vertical_stripes', short: 'FCB' },
  'atlético de madrid': { primary: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', shape: 'shield', pattern: 'canton_stripes', short: 'ATM' },
  'athletic club': { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shape: 'shield', pattern: 'vertical_stripes', short: 'ATH' },
  'real sociedad': { primary: '#2563eb', secondary: '#ffffff', accent: '#facc15', shape: 'shield', pattern: 'vertical_stripes', short: 'RSO' },
  villarreal: { primary: '#facc15', secondary: '#1d4ed8', accent: '#dc2626', shape: 'circle', pattern: 'solid', short: 'VIL' },
  'real betis': { primary: '#16a34a', secondary: '#ffffff', accent: '#facc15', shape: 'classic', pattern: 'vertical_stripes', short: 'BET' },
  sevilla: { primary: '#ffffff', secondary: '#dc2626', accent: '#facc15', shape: 'shield', pattern: 'vertical_stripes', short: 'SEV' },
  girona: { primary: '#dc2626', secondary: '#ffffff', accent: '#facc15', shape: 'circle', pattern: 'vertical_stripes', short: 'GIR' },
  valencia: { primary: '#ffffff', secondary: '#f97316', accent: '#111111', shape: 'shield', pattern: 'tricolor_band', short: 'VCF' },

  // INGLATERRA — PREMIER LEAGUE
  'manchester city': { primary: '#38bdf8', secondary: '#ffffff', accent: '#1e3a8a', shape: 'circle', pattern: 'solid', short: 'MCI' },
  arsenal: { primary: '#dc2626', secondary: '#ffffff', accent: '#facc15', shape: 'shield', pattern: 'solid', short: 'ARS' },
  liverpool: { primary: '#b91c1c', secondary: '#facc15', accent: '#ffffff', shape: 'shield', pattern: 'solid', short: 'LFC' },
  chelsea: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#facc15', shape: 'circle', pattern: 'solid', short: 'CFC' },
  'manchester united': { primary: '#dc2626', secondary: '#facc15', accent: '#111111', shape: 'classic', pattern: 'solid', short: 'MUN' },
  'tottenham hotspur': { primary: '#ffffff', secondary: '#1e293b', accent: '#38bdf8', shape: 'shield', pattern: 'solid', short: 'TOT' },
  'newcastle united': { primary: '#111111', secondary: '#ffffff', accent: '#facc15', shape: 'shield', pattern: 'vertical_stripes', short: 'NEW' },
  'aston villa': { primary: '#7f1d1d', secondary: '#38bdf8', accent: '#facc15', shape: 'shield', pattern: 'halves', short: 'AVL' },
  brighton: { primary: '#2563eb', secondary: '#ffffff', accent: '#facc15', shape: 'circle', pattern: 'vertical_stripes', short: 'BHA' },
  'west ham united': { primary: '#7f1d1d', secondary: '#38bdf8', accent: '#facc15', shape: 'shield', pattern: 'solid', short: 'WHU' },
  everton: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#facc15', shape: 'shield', pattern: 'solid', short: 'EVE' },
  wolverhampton: { primary: '#f59e0b', secondary: '#111111', accent: '#111111', shape: 'diamond', pattern: 'solid', short: 'WOL' },
  'nottingham forest': { primary: '#dc2626', secondary: '#ffffff', accent: '#ffffff', shape: 'shield', pattern: 'solid', stars: 2, short: 'NFO' },
}

const FALLBACK_PALETTES: [string, string, string][] = [
  ['#dc2626', '#111827', '#ffffff'],
  ['#16a34a', '#ffffff', '#facc15'],
  ['#2563eb', '#ffffff', '#facc15'],
  ['#111827', '#ffffff', '#ef4444'],
  ['#7c3aed', '#f8fafc', '#facc15'],
  ['#ea580c', '#18181b', '#ffffff'],
  ['#ca8a04', '#1e293b', '#ffffff'],
  ['#0891b2', '#f8fafc', '#1e293b'],
  ['#be123c', '#f8fafc', '#facc15'],
  ['#1d4ed8', '#ef4444', '#ffffff'],
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

function getShapePath(shape: CrestShape): string {
  switch (shape) {
    case 'circle':
      return 'M32 6A26 26 0 1 0 32 58A26 26 0 1 0 32 6Z'
    case 'classic':
      return 'M10 10C18 6 46 6 54 10V28C54 44 43 54 32 58C21 54 10 44 10 28V10Z'
    case 'diamond':
      return 'M32 5L57 20V44L32 59L7 44V20L32 5Z'
    case 'shield':
    default:
      return 'M10 8H54V30C54 45 43 54 32 58C21 54 10 45 10 30V8Z'
  }
}

export function ClubCrest({
  name,
  shortName,
  primaryColor,
  secondaryColor,
  customCrest,
  size = 36,
  className = '',
}: {
  name: string
  shortName?: string | null
  primaryColor?: string | null
  secondaryColor?: string | null
  customCrest?: CustomCrestConfig | null
  size?: number
  className?: string
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const [storedCrest, setStoredCrest] = useState<CustomCrestConfig | null>(null)
  const key = (name || '').trim().toLowerCase()

  useEffect(() => {
    if (customCrest !== undefined) return
    setStoredCrest(getCustomClubCrest(key))
  }, [customCrest, key])

  const activeCustom = customCrest !== undefined ? customCrest : storedCrest

  if (activeCustom?.type === 'IMAGE' && activeCustom.dataUrl) {
    return (
      <img
        src={activeCustom.dataUrl}
        alt={`Escudo ${name}`}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 drop-shadow-sm select-none ${className}`}
      />
    )
  }

  const realCrestUrl = activeCustom ? undefined : CLUB_CREST_URLS[key]

  if (realCrestUrl && !imgFailed) {
    return (
      <img
        src={realCrestUrl}
        alt={`Escudo ${name}`}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`object-contain shrink-0 drop-shadow-sm select-none ${className}`}
      />
    )
  }

  const known = activeCustom ? undefined : CLUB_IDENTITIES[key]
  const hash = hashString(
    activeCustom?.type === 'SVG'
      ? `${name}-${activeCustom.shape}-${activeCustom.pattern}-${activeCustom.primary}-${activeCustom.secondary}`
      : name || 'Club'
  )
  const [fbPrimary, fbSecondary, fbAccent] = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length]

  const primary =
    (activeCustom?.type === 'SVG' ? activeCustom.primary : null) ||
    primaryColor ||
    known?.primary ||
    fbPrimary
  const secondary =
    (activeCustom?.type === 'SVG' ? activeCustom.secondary : null) ||
    secondaryColor ||
    known?.secondary ||
    fbSecondary
  const accent =
    (activeCustom?.type === 'SVG' ? activeCustom.accent : null) ||
    known?.accent ||
    fbAccent
  const shape: CrestShape =
    (activeCustom?.type === 'SVG' ? activeCustom.shape : null) ||
    known?.shape ||
    (['shield', 'circle', 'classic'][hash % 3] as CrestShape)
  const pattern: CrestPattern =
    (activeCustom?.type === 'SVG' ? activeCustom.pattern : null) ||
    known?.pattern ||
    (['vertical_stripes', 'horizontal_hoops', 'diagonal_sash', 'halves'][hash % 4] as CrestPattern)
  const stars = known?.stars || 0
  const label = (
    (activeCustom?.type === 'SVG' ? activeCustom.short : null) ||
    known?.short ||
    shortName ||
    name.replace(/[^A-Za-z]/g, '').slice(0, 3) ||
    'CLB'
  )
    .toUpperCase()
    .slice(0, 4)

  const clipId = `crest-${hash}-${size}`
  const path = getShapePath(shape)

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-md ${className}`}
      aria-label={`Escudo ${name}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={path} />
        </clipPath>
        <linearGradient id={`gloss-${clipId}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.25" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="4" y="4" width="56" height="56" fill={primary} />

        {pattern === 'vertical_stripes' && (
          <>
            <rect x="16" y="4" width="8" height="56" fill={secondary} />
            <rect x="32" y="4" width="8" height="56" fill={secondary} />
            <rect x="48" y="4" width="8" height="56" fill={secondary} />
          </>
        )}

        {pattern === 'horizontal_hoops' && (
          <>
            <rect x="4" y="14" width="56" height="9" fill={secondary} />
            <rect x="4" y="32" width="56" height="9" fill={secondary} />
            <rect x="4" y="50" width="56" height="9" fill={secondary} />
          </>
        )}

        {pattern === 'diagonal_sash' && (
          <path d="M4 46L46 4H60L18 60H4V46Z" fill={secondary} />
        )}

        {pattern === 'halves' && <rect x="32" y="4" width="32" height="56" fill={secondary} />}

        {pattern === 'tricolor_band' && (
          <>
            <rect x="4" y="4" width="56" height="20" fill={secondary} />
            <rect x="4" y="40" width="56" height="20" fill={accent} />
          </>
        )}

        {pattern === 'canton_stripes' && (
          <>
            <rect x="16" y="4" width="8" height="56" fill={secondary} />
            <rect x="32" y="4" width="8" height="56" fill={secondary} />
            <rect x="48" y="4" width="8" height="56" fill={secondary} />
            <polygon points="4,4 36,4 4,34" fill={accent} />
          </>
        )}

        {/* Faixa de contraste para sigla */}
        <rect x="4" y="24" width="56" height="16" fill="#090d16" fillOpacity="0.82" />
        <rect x="4" y="23.5" width="56" height="1" fill={accent} fillOpacity="0.85" />
        <rect x="4" y="39.5" width="56" height="1" fill={accent} fillOpacity="0.85" />

        {/* Brilho sutil 3D */}
        <rect x="4" y="4" width="56" height="56" fill={`url(#gloss-${clipId})`} />
      </g>

      {/* Borda metálica */}
      <path d={path} stroke="rgba(255,255,255,0.6)" strokeWidth="2.4" />

      {/* Estrelas de títulos */}
      {stars > 0 && (
        <g fill="#facc15">
          {Array.from({ length: Math.min(5, stars) }).map((_, idx) => {
            const total = Math.min(5, stars)
            const cx = 32 + (idx - (total - 1) / 2) * 7.5
            return <circle key={idx} cx={cx} cy="15.5" r="2.2" />
          })}
        </g>
      )}

      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill="#ffffff"
        fontSize={label.length >= 4 ? '10.5' : '12.5'}
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.6"
      >
        {label}
      </text>
    </svg>
  )
}
