'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  CUSTOM_AVATAR_STORAGE_KEY,
  decodeProAvatarKey,
  LICENSE_FRAMES,
  MANAGER_ARCHETYPES,
  MANAGER_PORTRAITS,
  type LicenseFrame,
  type ManagerArchetype,
} from '@/lib/avatar/managerAvatar'

/**
 * Retrato em alta definição do Treinador (Personagem do Estúdio Pro,
 * Retrato Fotorealista ou Foto Própria) com moldura metálica da Licença Pro.
 */
export function ManagerAvatar({
  avatarKey,
  customPhotoUrl,
  size = 48,
  className = '',
}: {
  avatarKey?: string | null
  customPhotoUrl?: string | null
  size?: number
  className?: string
}) {
  const decoded = useMemo(() => decodeProAvatarKey(avatarKey), [avatarKey])
  const [storedCustom, setStoredCustom] = useState<string | null>(null)

  useEffect(() => {
    if (!decoded.isCustom || customPhotoUrl) return
    try {
      const saved = window.localStorage.getItem(CUSTOM_AVATAR_STORAGE_KEY)
      if (saved) setStoredCustom(saved)
    } catch {
      // ignore
    }
  }, [decoded.isCustom, customPhotoUrl])

  const src =
    customPhotoUrl ||
    (decoded.isCustom ? storedCustom : decoded.imageUrl) ||
    MANAGER_PORTRAITS[2].imageUrl

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-xl overflow-hidden shrink-0 ring-2 ${decoded.frame.ringClass} bg-[#090D16] shadow-lg select-none ${className}`}
    >
      <img
        src={src}
        alt="Retrato do Treinador"
        width={size}
        height={size}
        className="w-full h-full object-cover object-top contrast-[1.04]"
      />
      {/* Rim-light sutil de estádio */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-emerald-400/10" />
    </div>
  )
}

/**
 * Cartão Oficial 3D de Licença Pro do Treinador (estilo FIFA / FM Pro)
 * com inclinação 3D interativa, reflexo holográfico e DNA Técnico ao vivo.
 */
export function ManagerLicenseCard3D({
  imageSrc,
  frameId,
  archetype,
  managerName,
  nationality,
  age,
  reputation,
  experienceLabel,
}: {
  imageSrc: string
  frameId: LicenseFrame['id']
  archetype?: ManagerArchetype
  managerName?: string
  nationality?: string
  age?: string
  reputation?: number
  experienceLabel?: string
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30 })
  const frame = LICENSE_FRAMES.find((f) => f.id === frameId) || LICENSE_FRAMES[0]
  const arch = archetype || MANAGER_ARCHETYPES[0]

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: -(y - 0.5) * 16,
      ry: (x - 0.5) * 18,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    })
  }

  const statItems = [
    { label: 'TAT', val: arch.stats.tat },
    { label: 'GES', val: arch.stats.ges },
    { label: 'BAS', val: arch.stats.bas },
    { label: 'NEG', val: arch.stats.neg },
  ]

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 })}
      className="flex flex-col items-center justify-center py-1 select-none"
      style={{ perspective: '950px' }}
    >
      <div
        className={`relative w-full max-w-[285px] rounded-2xl border-2 bg-gradient-to-b ${frame.cardGradient} p-4 shadow-[0_24px_48px_rgba(0,0,0,0.65)] transition-transform duration-150 ease-out overflow-hidden`}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Brilho holográfico dinâmico */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35 transition-opacity"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.32), transparent 55%)`,
          }}
        />

        {/* Topo do Cartão */}
        <div className="relative flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <img src="/logo.png" alt="Onze" className="h-5 w-5 rounded" />
            <span className={`text-[9px] font-black uppercase tracking-[0.22em] ${frame.accentText}`}>
              ONZE PRO LICENSE
            </span>
          </div>
          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-black/55 text-white border border-white/15">
            REP {reputation ?? 30}
          </span>
        </div>

        {/* Retrato / Personagem */}
        <div className={`relative aspect-square w-full rounded-xl overflow-hidden ring-2 ${frame.ringClass} bg-[#060B12] shadow-inner`}>
          <img
            src={imageSrc}
            alt={managerName || 'Treinador'}
            className="w-full h-full object-cover object-top contrast-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
          <div className="absolute top-2 right-2">
            <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/65 text-white/95 border border-white/15 backdrop-blur-sm">
              {arch.shortLabel}
            </span>
          </div>
          <div className="absolute bottom-2.5 left-3 right-3">
            <div className="font-black text-lg text-white leading-tight truncate drop-shadow">
              {managerName?.trim() || 'Seu Nome Aqui'}
            </div>
            <div className="text-[11px] text-slate-300 font-medium truncate">
              {nationality || 'Brasil'} • {age || '35'} anos
            </div>
          </div>
        </div>

        {/* DNA Técnico do Manager */}
        <div className="relative mt-3 grid grid-cols-4 gap-1.5 bg-black/35 rounded-xl p-2 border border-white/10">
          {statItems.map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-[9px] font-bold tracking-wider text-slate-400">{s.label}</div>
              <div className={`text-xs font-black ${frame.accentText}`}>{s.val}</div>
              <div className="mt-1 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${s.val}%`, backgroundColor: frame.swatch }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Rodapé da Carta */}
        <div className="relative mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
          <span className="text-slate-400 uppercase tracking-wider font-semibold truncate">
            {experienceLabel || 'Semiprofissional'}
          </span>
          <span className={`font-black ${frame.accentText}`}>2026</span>
        </div>
      </div>
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground mt-2.5">
        Cartão Oficial 3D • Mova o mouse para girar
      </span>
    </div>
  )
}
