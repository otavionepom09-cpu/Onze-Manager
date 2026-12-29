'use client'

import { useState } from 'react'
import {
  decodeAvatarConfig,
  EYE_COLORS,
  HAIR_COLORS,
  OUTFITS,
  SKIN_TONES,
  type ManagerAvatarConfig,
} from '@/lib/avatar/managerAvatar'

/**
 * Retrato 2D com sombreamento 3D volumétrico do Manager.
 * Usado na Sidebar, Dashboard, Central de Carreiras e dentro do Palco 3D.
 */
export function ManagerAvatar({
  avatarKey,
  config,
  size = 48,
  className = '',
}: {
  avatarKey?: string | null
  config?: ManagerAvatarConfig
  size?: number
  className?: string
}) {
  const c = config || decodeAvatarConfig(avatarKey)
  const skin = SKIN_TONES[c.skin] || SKIN_TONES[1]
  const hair = HAIR_COLORS[c.hairColor] || HAIR_COLORS[0]
  const eye = EYE_COLORS[c.eyeColor] || EYE_COLORS[0]
  const outfit = OUTFITS[c.outfit] || OUTFITS[0]
  const isFem = c.gender === 'F'
  const uid = `av-${c.gender}-${c.skin}-${c.hairStyle}-${c.hairColor}-${c.outfit}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`rounded-2xl shrink-0 select-none ${className}`}
      aria-label="Avatar do Treinador"
    >
      <defs>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
          <stop offset="65%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#070B14" />
        </radialGradient>
        <radialGradient id={`${uid}-skin`} cx="42%" cy="35%" r="65%">
          <stop offset="0%" stopColor={skin.base} />
          <stop offset="100%" stopColor={skin.shadow} />
        </radialGradient>
        <linearGradient id={`${uid}-hair`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={hair.highlight} />
          <stop offset="100%" stopColor={hair.hex} />
        </linearGradient>
      </defs>

      {/* Fundo de estádio escuro com holofote */}
      <rect width="120" height="120" rx="22" fill={`url(#${uid}-bg)`} />

      {/* Cabelo de fundo para estilos longos / coque */}
      {c.hairStyle === 5 && (
        <circle cx="60" cy="20" r="14" fill={`url(#${uid}-hair)`} />
      )}
      {c.hairStyle === 6 && (
        <path
          d="M28 45 C24 72, 26 96, 36 108 L84 108 C94 96, 96 72, 92 45 C90 24, 30 24, 28 45 Z"
          fill={`url(#${uid}-hair)`}
        />
      )}
      {c.hairStyle === 7 && (
        <path
          d="M26 48 C20 66, 26 84, 22 104 L98 104 C94 84, 100 66, 94 48 C90 22, 30 22, 26 48 Z"
          fill={`url(#${uid}-hair)`}
        />
      )}
      {c.hairStyle === 4 && (
        <circle cx="60" cy="44" r="34" fill={`url(#${uid}-hair)`} />
      )}

      {/* Ombros e Traje */}
      <path
        d={isFem ? 'M22 120 C24 94, 38 86, 60 86 C82 86, 96 94, 98 120 Z' : 'M16 120 C18 92, 35 84, 60 84 C85 84, 102 92, 104 120 Z'}
        fill={outfit.primary}
      />
      {/* Camisa interna / Gola */}
      <polygon points="48,85 60,104 72,85" fill={outfit.shirt} />
      {/* Gravata ou detalhe esportivo */}
      {c.outfit === 0 || c.outfit === 3 ? (
        <polygon points="57,91 63,91 62,112 60,116 58,112" fill={outfit.accent} />
      ) : (
        <path d="M46 88 L60 100 L74 88" fill="none" stroke={outfit.accent} strokeWidth="3" strokeLinecap="round" />
      )}

      {/* Pescoço */}
      <rect x="51" y="72" width="18" height="18" rx="7" fill={skin.shadow} />

      {/* Orelhas */}
      <circle cx="33" cy="56" r="5.5" fill={skin.shadow} />
      <circle cx="87" cy="56" r="5.5" fill={skin.shadow} />

      {/* Rosto com sombreamento 3D */}
      <path
        d={
          isFem
            ? 'M35 50 C35 30, 85 30, 85 50 C85 69, 73 82, 60 82 C47 82, 35 69, 35 50 Z'
            : 'M34 49 C34 29, 86 29, 86 49 C86 68, 76 83, 60 83 C44 83, 34 68, 34 49 Z'
        }
        fill={`url(#${uid}-skin)`}
      />

      {/* Barba / Bigode */}
      {c.beard === 1 && (
        <path
          d="M38 62 C39 76, 49 83, 60 83 C71 83, 81 76, 82 62 C78 72, 70 76, 60 76 C50 76, 42 72, 38 62 Z"
          fill={hair.hex}
          opacity="0.28"
        />
      )}
      {c.beard === 2 && (
        <path
          d="M37 60 C38 76, 48 84, 60 84 C72 84, 82 76, 83 60 C79 71, 70 75, 60 75 C50 75, 41 71, 37 60 Z"
          fill={hair.hex}
          opacity="0.88"
        />
      )}
      {c.beard === 3 && (
        <path
          d="M35 58 C35 78, 46 90, 60 90 C74 90, 85 78, 85 58 C80 70, 71 74, 60 74 C49 74, 40 70, 35 58 Z"
          fill={hair.hex}
        />
      )}
      {c.beard === 4 && (
        <path
          d="M50 70 C52 80, 56 85, 60 85 C64 85, 68 80, 70 70 C67 74, 64 76, 60 76 C56 76, 53 74, 50 70 Z"
          fill={hair.hex}
        />
      )}

      {/* Sobrancelhas */}
      <path
        d={
          c.expression === 3
            ? 'M42 46 L54 49 M78 46 L66 49'
            : 'M42 47 Q48 44 54 47 M66 47 Q72 44 78 47'
        }
        stroke={hair.hex}
        strokeWidth={isFem ? '2.2' : '2.8'}
        strokeLinecap="round"
        fill="none"
      />

      {/* Olhos */}
      <ellipse cx="48" cy="54" rx="4.2" ry="3.4" fill="#FFFFFF" />
      <ellipse cx="72" cy="54" rx="4.2" ry="3.4" fill="#FFFFFF" />
      <circle cx="48.5" cy="54" r="2.4" fill={eye.hex} />
      <circle cx="72.5" cy="54" r="2.4" fill={eye.hex} />
      <circle cx="49.2" cy="53.2" r="0.8" fill="#FFFFFF" />
      <circle cx="73.2" cy="53.2" r="0.8" fill="#FFFFFF" />

      {/* Nariz sutil */}
      <path d="M60 55 L58.5 63 L62 63.5" fill="none" stroke={skin.shadow} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Boca / Expressão */}
      {c.expression === 0 && (
        <path d="M52 70 Q60 75 68 70" fill="none" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {c.expression === 1 && (
        <path d="M53 71 L67 71" fill="none" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {c.expression === 2 && (
        <path d="M51 69 Q60 78 69 69 Z" fill="#FFFFFF" stroke="#7C2D12" strokeWidth="1.8" />
      )}
      {c.expression === 3 && (
        <path d="M53 72 Q60 69 67 72" fill="none" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Cabelo frontal */}
      {c.hairStyle === 1 && (
        <path d="M34 48 C34 26, 86 26, 86 48 C81 37, 70 34, 60 35 C49 34, 39 37, 34 48 Z" fill={`url(#${uid}-hair)`} />
      )}
      {c.hairStyle === 2 && (
        <path d="M33 49 C32 23, 86 22, 87 48 C80 35, 65 32, 46 39 C40 41, 36 45, 33 49 Z" fill={`url(#${uid}-hair)`} />
      )}
      {c.hairStyle === 3 && (
        <path d="M32 50 C30 22, 90 22, 88 50 C82 36, 72 32, 60 36 C48 32, 38 37, 32 50 Z" fill={`url(#${uid}-hair)`} />
      )}
      {c.hairStyle === 5 && (
        <path d="M34 49 C35 28, 85 28, 86 49 C80 38, 70 35, 60 35 C50 35, 40 38, 34 49 Z" fill={`url(#${uid}-hair)`} />
      )}
      {(c.hairStyle === 6 || c.hairStyle === 7) && (
        <path d="M33 49 C35 26, 85 26, 87 49 C78 36, 66 34, 52 38 C43 40, 37 44, 33 49 Z" fill={`url(#${uid}-hair)`} />
      )}

      {/* Acessórios */}
      {c.glasses === 1 && (
        <g stroke="#E2E8F0" strokeWidth="2" fill="rgba(255,255,255,0.08)">
          <rect x="40" y="49" width="16" height="10" rx="3" />
          <rect x="64" y="49" width="16" height="10" rx="3" />
          <line x1="56" y1="54" x2="64" y2="54" />
        </g>
      )}
      {c.glasses === 2 && (
        <g stroke="#111827" strokeWidth="2" fill="#0F172A">
          <rect x="39" y="49" width="17" height="10" rx="3" />
          <rect x="64" y="49" width="17" height="10" rx="3" />
          <line x1="56" y1="53" x2="64" y2="53" />
        </g>
      )}
      {c.glasses === 3 && (
        <g>
          <path d="M32 54 C32 24, 88 24, 88 54" fill="none" stroke="#10B981" strokeWidth="3" />
          <rect x="29" y="50" width="6" height="12" rx="3" fill="#0F172A" stroke="#10B981" strokeWidth="1.5" />
          <rect x="85" y="50" width="6" height="12" rx="3" fill="#0F172A" stroke="#10B981" strokeWidth="1.5" />
          <path d="M87 60 Q82 70 68 71" fill="none" stroke="#10B981" strokeWidth="1.8" />
        </g>
      )}
    </svg>
  )
}

/**
 * Palco 3D interativo (tilt 3D suave ao mover o mouse + iluminação de estádio)
 * usado na tela de criação de personagem da Nova Carreira.
 */
export function ManagerAvatarStage3D({
  config,
  name,
}: {
  config: ManagerAvatarConfig
  name?: string
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ rx: -y * 22, ry: x * 26 })
  }

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="relative flex flex-col items-center justify-center p-6 rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/50 via-[#0B1120] to-[#070B14] overflow-hidden select-none"
      style={{ perspective: '700px' }}
    >
      <div className="absolute inset-0 opacity-30 pointer-events-none bg-[radial-gradient(circle_at_50%_20%,rgba(16,185,129,0.4),transparent_65%)]" />
      <div
        className="transition-transform duration-150 ease-out drop-shadow-[0_20px_30px_rgba(0,0,0,0.65)]"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <ManagerAvatar config={config} size={172} className="ring-2 ring-emerald-400/50 shadow-2xl" />
      </div>
      <div className="mt-3 text-center">
        <div className="font-black text-base text-white">
          {name?.trim() || 'Seu Treinador'}
        </div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-emerald-400 font-semibold">
          Passe o mouse para girar em 3D
        </div>
      </div>
    </div>
  )
}
