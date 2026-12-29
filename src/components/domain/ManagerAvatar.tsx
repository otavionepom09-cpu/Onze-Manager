'use client'

import { useEffect, useState } from 'react'
import {
  CUSTOM_AVATAR_STORAGE_KEY,
  decodeProAvatarKey,
  LICENSE_FRAMES,
  MANAGER_PORTRAITS,
  type LicenseFrame,
} from '@/lib/avatar/managerAvatar'

/**
 * Retrato fotorealista em alta definição do Treinador com acabamento editorial
 * de estádio + moldura metálica da Licença Pro.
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
  const decoded = decodeProAvatarKey(avatarKey)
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
        className="w-full h-full object-cover object-top contrast-[1.06] saturate-[0.95]"
      />
      {/* Rim-light sutil de estádio */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-emerald-400/10" />
    </div>
  )
}

/**
 * Cartão Oficial 3D de Licença Pro do Treinador (estilo FIFA / FM Pro)
 * com inclinação 3D interativa e reflexo holográfico seguindo o mouse.
 */
export function ManagerLicenseCard3D({
  portraitId,
  frameId,
  customPhotoUrl,
  managerName,
  nationality,
  age,
  reputation,
  experienceLabel,
}: {
  portraitId: string
  frameId: LicenseFrame['id']
  customPhotoUrl?: string | null
  managerName?: string
  nationality?: string
  age?: string
  reputation?: number
  experienceLabel?: string
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30 })
  const frame = LICENSE_FRAMES.find((f) => f.id === frameId) || LICENSE_FRAMES[0]
  const preset = MANAGER_PORTRAITS.find((p) => p.id === portraitId) || MANAGER_PORTRAITS[2]
  const src = portraitId === 'custom' && customPhotoUrl ? customPhotoUrl : preset.imageUrl

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: -(y - 0.5) * 18,
      ry: (x - 0.5) * 20,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    })
  }

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 })}
      className="flex flex-col items-center justify-center py-2 select-none"
      style={{ perspective: '900px' }}
    >
      <div
        className={`relative w-full max-w-[270px] rounded-2xl border-2 bg-gradient-to-b ${frame.cardGradient} p-4 shadow-[0_24px_48px_rgba(0,0,0,0.65)] transition-transform duration-150 ease-out overflow-hidden`}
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
          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-black/50 text-white border border-white/15">
            REP {reputation ?? 30}
          </span>
        </div>

        {/* Retrato Fotorealista */}
        <div className={`relative aspect-square w-full rounded-xl overflow-hidden ring-2 ${frame.ringClass} bg-black shadow-inner`}>
          <img
            src={src}
            alt={managerName || 'Treinador'}
            className="w-full h-full object-cover object-top contrast-[1.06] saturate-[0.95]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3">
            <div className="font-black text-lg text-white leading-tight truncate drop-shadow">
              {managerName?.trim() || 'Seu Nome Aqui'}
            </div>
            <div className="text-[11px] text-slate-300 font-medium truncate">
              {nationality || 'Brasil'} • {age || '35'} anos
            </div>
          </div>
        </div>

        {/* Rodapé da Carta */}
        <div className="relative mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px]">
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
