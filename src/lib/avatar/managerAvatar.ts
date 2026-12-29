/**
 * Onze Manager Pro License — Identidade Visual Fotorealista do Treinador.
 * Codificação compacta em `managers.avatar_key`: "pro:<portraitId>:<frameId>"
 * (ex: "pro:3:emerald" — 13 caracteres, 100% compatível com o banco atual).
 */

export interface ManagerPortraitPreset {
  id: string
  label: string
  roleTag: string
  imageUrl: string
}

export interface LicenseFrame {
  id: 'emerald' | 'gold' | 'obsidian' | 'crimson'
  label: string
  ringClass: string
  cardGradient: string
  accentText: string
  swatch: string
}

export const MANAGER_PORTRAITS: ManagerPortraitPreset[] = [
  {
    id: '1',
    label: 'Tático Moderno',
    roleTag: 'Estrategista',
    imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '2',
    label: 'Treinadora Pro',
    roleTag: 'Visionária',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '3',
    label: 'Comandante Veterano',
    roleTag: 'Experiência',
    imageUrl: '/avatars/veteran.jpg',
  },
  {
    id: '4',
    label: 'Líder de Vestiário',
    roleTag: 'Motivador',
    imageUrl: 'https://images.unsplash.com/photo-1531384441138-2736e62e0919?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '5',
    label: 'Gestora Moderna',
    roleTag: 'Liderança',
    imageUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '6',
    label: 'Executivo de Campo',
    roleTag: 'Disciplinador',
    imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '7',
    label: 'Treinadora de Elite',
    roleTag: 'Tática',
    imageUrl: 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=400&h=400&q=85',
  },
  {
    id: '8',
    label: 'Mestre Clássico',
    roleTag: 'Formador',
    imageUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&h=400&q=85',
  },
]

export const LICENSE_FRAMES: LicenseFrame[] = [
  {
    id: 'emerald',
    label: 'Esmeralda Pro',
    ringClass: 'ring-emerald-400/70',
    cardGradient: 'from-emerald-950 via-[#0B1220] to-[#070B14] border-emerald-400/50',
    accentText: 'text-emerald-400',
    swatch: '#10B981',
  },
  {
    id: 'gold',
    label: 'Ouro Lendário',
    ringClass: 'ring-amber-400/75',
    cardGradient: 'from-amber-950/90 via-[#12101A] to-[#070B14] border-amber-400/60',
    accentText: 'text-amber-300',
    swatch: '#F59E0B',
  },
  {
    id: 'obsidian',
    label: 'Obsidiana Carbono',
    ringClass: 'ring-slate-300/60',
    cardGradient: 'from-slate-800/90 via-[#0C101A] to-[#05070D] border-white/25',
    accentText: 'text-slate-200',
    swatch: '#94A3B8',
  },
  {
    id: 'crimson',
    label: 'Rubi Clássico',
    ringClass: 'ring-rose-500/70',
    cardGradient: 'from-rose-950/90 via-[#120C14] to-[#070B14] border-rose-500/50',
    accentText: 'text-rose-400',
    swatch: '#F43F5E',
  },
]

export const CUSTOM_AVATAR_STORAGE_KEY = 'onze_manager_custom_photo'

export function encodeProAvatarKey(portraitId: string, frameId: LicenseFrame['id']): string {
  return `pro:${portraitId}:${frameId}`
}

export function decodeProAvatarKey(key?: string | null): {
  portraitId: string
  frame: LicenseFrame
  imageUrl: string | null
  isCustom: boolean
} {
  let portraitId = '3'
  let frameId: LicenseFrame['id'] = 'emerald'

  if (key && key.startsWith('pro:')) {
    const parts = key.split(':')
    if (parts[1]) portraitId = parts[1]
    if (parts[2] && LICENSE_FRAMES.some((f) => f.id === parts[2])) {
      frameId = parts[2] as LicenseFrame['id']
    }
  }

  const frame = LICENSE_FRAMES.find((f) => f.id === frameId) || LICENSE_FRAMES[0]
  if (portraitId === 'custom') {
    return { portraitId: 'custom', frame, imageUrl: null, isCustom: true }
  }
  const preset = MANAGER_PORTRAITS.find((p) => p.id === portraitId) || MANAGER_PORTRAITS[2]
  return { portraitId: preset.id, frame, imageUrl: preset.imageUrl, isCustom: false }
}
