'use client'

import React from 'react'
import { getRealClubKits, type KitDesign } from '@/lib/constants/realClubKits'
import { ClubCrest } from './ClubCrest'

export function ClubKit({
  clubName,
  clubShortName,
  variant = 'home',
  view = 'front',
  jerseyNumber,
  playerName,
  size = 136,
  showShorts = true,
}: {
  clubName: string
  clubShortName?: string | null
  variant?: 'home' | 'away' | 'gk'
  view?: 'front' | 'back'
  jerseyNumber?: number | string
  playerName?: string
  size?: number
  showShorts?: boolean
}) {
  const kits = getRealClubKits(clubName)
  const kit: KitDesign = kits[variant]
  const uid = `kit-${variant}-${view}-${(clubName || 'c').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}-${jerseyNumber || 0}`

  // Silhueta realista de camisa de futebol (viewBox 0 0 120 130)
  const torsoPath =
    'M36 14 L46 10 Q60 18 74 10 L84 14 L112 32 L100 54 L88 46 L88 114 Q60 120 32 114 L32 46 L20 54 L8 32 Z'

  return (
    <div className="relative inline-flex flex-col items-center select-none" style={{ width: size }}>
      <div className="relative" style={{ width: size, height: Math.round(size * 1.08) }}>
        <svg
          viewBox="0 0 120 130"
          width={size}
          height={Math.round(size * 1.08)}
          className="drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
        >
          <defs>
            <clipPath id={`clip-${uid}`}>
              <path d={torsoPath} />
            </clipPath>
            <linearGradient id={`shade-${uid}`} x1="0" y1="0" x2="120" y2="130" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
            </linearGradient>
          </defs>

          <g clipPath={`url(#clip-${uid})`}>
            {/* Base */}
            <rect x="0" y="0" width="120" height="130" fill={kit.primary} />

            {/* Padrões oficiais do clube */}
            {kit.pattern === 'vertical_stripes' && (
              <>
                <rect x="34" y="0" width="10" height="130" fill={kit.secondary} />
                <rect x="55" y="0" width="10" height="130" fill={kit.secondary} />
                <rect x="76" y="0" width="10" height="130" fill={kit.secondary} />
              </>
            )}

            {kit.pattern === 'horizontal_hoops' && (
              <>
                <rect x="0" y="24" width="120" height="14" fill={kit.secondary} />
                <rect x="0" y="52" width="120" height="14" fill={kit.secondary} />
                <rect x="0" y="80" width="120" height="14" fill={kit.secondary} />
                <rect x="0" y="106" width="120" height="14" fill={kit.secondary} />
              </>
            )}

            {kit.pattern === 'diagonal_sash' && (
              <path d="M18 122 L84 6 L104 6 L38 122 Z" fill={kit.secondary} />
            )}

            {kit.pattern === 'chest_band' && (
              <rect x="0" y="44" width="120" height="24" fill={kit.secondary} />
            )}

            {kit.pattern === 'tricolor_chest' && (
              <>
                <rect x="0" y="42" width="120" height="10" fill={kit.secondary} />
                <rect x="0" y="52" width="120" height="4" fill="#ffffff" />
                <rect x="0" y="56" width="120" height="10" fill={kit.accent} />
              </>
            )}

            {kit.pattern === 'center_stripe' && (
              <>
                <rect x="49" y="0" width="22" height="130" fill={kit.secondary} />
                <rect x="46" y="0" width="3" height="130" fill={kit.accent} />
                <rect x="71" y="0" width="3" height="130" fill={kit.accent} />
              </>
            )}

            {kit.pattern === 'sleeves_contrast' && (
              <>
                <rect x="0" y="0" width="33" height="70" fill={kit.secondary} />
                <rect x="87" y="0" width="33" height="70" fill={kit.secondary} />
              </>
            )}

            {kit.pattern === 'halves' && <rect x="60" y="0" width="60" height="130" fill={kit.secondary} />}

            {/* Punhos das mangas */}
            <path d="M8 32 L20 54 L24 51 L13 30 Z" fill={kit.secondary} />
            <path d="M112 32 L100 54 L96 51 L107 30 Z" fill={kit.secondary} />

            {/* Sombreamento 3D do tecido */}
            <rect x="0" y="0" width="120" height="130" fill={`url(#shade-${uid})`} />
          </g>

          {/* Gola e contorno da camisa */}
          <path d={torsoPath} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.6" />
          <path
            d="M44 11 Q60 24 76 11"
            fill="none"
            stroke={kit.accent}
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Costas: Nome + Número gigante oficial */}
          {view === 'back' && (
            <>
              {playerName && (
                <text
                  x="60"
                  y="40"
                  textAnchor="middle"
                  fill={kit.numberColor}
                  fontSize="9.5"
                  fontWeight="900"
                  fontFamily="system-ui, sans-serif"
                  letterSpacing="0.8"
                  stroke={kit.numberColor === '#ffffff' || kit.numberColor === '#f8fafc' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.45)'}
                  strokeWidth="0.6"
                >
                  {playerName.toUpperCase().slice(0, 12)}
                </text>
              )}
              {jerseyNumber !== undefined && (
                <text
                  x="60"
                  y="84"
                  textAnchor="middle"
                  fill={kit.numberColor}
                  fontSize="42"
                  fontWeight="900"
                  fontFamily="system-ui, sans-serif"
                  stroke={kit.numberColor === '#ffffff' || kit.numberColor === '#f8fafc' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.55)'}
                  strokeWidth="1.4"
                >
                  {jerseyNumber}
                </text>
              )}
            </>
          )}

          {/* Frente: Número discreto no peito direito se informado */}
          {view === 'front' && jerseyNumber !== undefined && (
            <text
              x="44"
              y="47"
              textAnchor="middle"
              fill={kit.numberColor}
              fontSize="12"
              fontWeight="900"
              fontFamily="system-ui, sans-serif"
              stroke={kit.numberColor === '#ffffff' || kit.numberColor === '#f8fafc' ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.4)'}
              strokeWidth="0.5"
            >
              {jerseyNumber}
            </text>
          )}
        </svg>

        {/* Escudo real do clube no lado esquerdo do peito (apenas na frente) */}
        {view === 'front' && (
          <div
            className="absolute"
            style={{
              top: Math.round(size * 0.27),
              right: Math.round(size * 0.27),
            }}
          >
            <ClubCrest
              name={clubName}
              shortName={clubShortName}
              size={Math.max(18, Math.round(size * 0.19))}
            />
          </div>
        )}
      </div>

      {/* Calção combinando */}
      {showShorts && (
        <div className="flex items-center gap-1.5 -mt-1">
          <span
            className="w-6 h-3 rounded-sm border border-white/25 shadow"
            style={{ backgroundColor: kit.shorts }}
            title="Calção oficial"
          />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {variant === 'home' ? 'Titular' : variant === 'away' ? 'Reserva' : 'Goleiro'}
          </span>
        </div>
      )}
    </div>
  )
}
