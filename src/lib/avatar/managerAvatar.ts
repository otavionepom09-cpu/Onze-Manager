/**
 * Onze Manager Pro Studio — Identidade Visual do Treinador.
 * Suporta 3 modos 100% compatíveis com `managers.avatar_key` (máx. 32 chars):
 *  1) Personagem Customizado (Estúdio Pro): "st:<10 hex chars>:<frame>:<arch>" (17 chars)
 *  2) Retrato Fotorealista de Estúdio:      "pro:<1..8>:<frame>"
 *  3) Foto Própria do Usuário:              "pro:custom:<frame>"
 */

import { createAvatar } from '@dicebear/core'
import * as personas from '@dicebear/personas'
import * as micah from '@dicebear/micah'

export interface ManagerPortraitPreset {
  id: string
  label: string
  roleTag: string
  imageUrl: string
}

export interface LicenseFrame {
  id: 'emerald' | 'gold' | 'obsidian' | 'crimson'
  code: 'e' | 'g' | 'o' | 'c'
  label: string
  ringClass: string
  cardGradient: string
  accentText: string
  swatch: string
}

export interface ManagerArchetype {
  id: number
  label: string
  shortLabel: string
  desc: string
  stats: { tat: number; ges: number; bas: number; neg: number }
}

export interface StudioCharacterConfig {
  style: 0 | 1 // 0 = Estúdio 2.5D (personas), 1 = Editorial Pro (micah)
  skin: number // 0..5
  hair: number // 0..13
  hairColor: number // 0..7
  eyes: number // 0..4
  mouth: number // 0..4
  beard: number // 0..6
  outfit: number // 0..3
  outfitColor: number // 0..5
  frame: LicenseFrame['id']
  archetype: number // 0..3
}

export const DEFAULT_STUDIO_CONFIG: StudioCharacterConfig = {
  style: 0,
  skin: 2,
  hair: 0,
  hairColor: 0,
  eyes: 0,
  mouth: 0,
  beard: 1,
  outfit: 0,
  outfitColor: 0,
  frame: 'emerald',
  archetype: 0,
}

export const STUDIO_STYLES = [
  { id: 0 as const, label: 'Estúdio 2.5D', desc: 'Volume e sombra suave' },
  { id: 1 as const, label: 'Editorial Pro', desc: 'Traço moderno limpo' },
]

export const STUDIO_SKIN_TONES = [
  { label: 'Claro', hex: 'f5d7c3' },
  { label: 'Pêssego', hex: 'e7b99a' },
  { label: 'Moreno Claro', hex: 'd49b72' },
  { label: 'Moreno', hex: 'b8784e' },
  { label: 'Pardo Escuro', hex: '8d5534' },
  { label: 'Retinto', hex: '5d3522' },
]

export const STUDIO_HAIR_COLORS = [
  { label: 'Preto', hex: '1c1917' },
  { label: 'Castanho Escuro', hex: '3f2718' },
  { label: 'Castanho Claro', hex: '784b2a' },
  { label: 'Loiro', hex: 'c7984c' },
  { label: 'Ruivo', hex: '9a3412' },
  { label: 'Grisalho', hex: '71717a' },
  { label: 'Platinado', hex: 'd4d4d8' },
  { label: 'Esmeralda', hex: '059669' },
]

export const STUDIO_OUTFIT_COLORS = [
  { label: 'Terno Preto', hex: '111827' },
  { label: 'Azul Marinho', hex: '1e3a5f' },
  { label: 'Grafite', hex: '334155' },
  { label: 'Verde Onze', hex: '065f46' },
  { label: 'Bordô', hex: '7f1d1d' },
  { label: 'Branco Clássico', hex: 'e2e8f0' },
]

export const STUDIO_HAIRS = [
  { label: 'Social Clássico', personas: 'shortCombover' as const, micah: 'fonze' as const },
  { label: 'Degradê Moderno', personas: 'fade' as const, micah: 'dannyPhantom' as const },
  { label: 'Raspado', personas: 'buzzcut' as const, micah: 'mrT' as const },
  { label: 'Careca', personas: 'bald' as const, micah: 'mrClean' as const },
  { label: 'Veterano', personas: 'balding' as const, micah: 'dougFunny' as const },
  { label: 'Cacheado Alto', personas: 'curlyHighTop' as const, micah: 'mrT' as const },
  { label: 'Cacheado Médio', personas: 'curly' as const, micah: 'full' as const },
  { label: 'Longo Solto', personas: 'long' as const, micah: 'full' as const },
  { label: 'Chanel Moderno', personas: 'bobCut' as const, micah: 'pixie' as const },
  { label: 'Chanel c/ Franja', personas: 'bobBangs' as const, micah: 'pixie' as const },
  { label: 'Coque Executivo', personas: 'straightBun' as const, micah: 'turban' as const },
  { label: 'Extra Longo', personas: 'extraLong' as const, micah: 'full' as const },
  { label: 'Lateral Raspada', personas: 'sideShave' as const, micah: 'dannyPhantom' as const },
  { label: 'Boné Técnico', personas: 'cap' as const, micah: 'fonze' as const },
]

export const STUDIO_EYES = [
  { label: 'Focado', personas: 'open' as const, micah: 'eyes' as const, glasses: null },
  { label: 'Confiante', personas: 'happy' as const, micah: 'smiling' as const, glasses: null },
  { label: 'Óculos de Grau', personas: 'glasses' as const, micah: 'eyes' as const, glasses: 'square' as const },
  { label: 'Óculos Redondo', personas: 'glasses' as const, micah: 'round' as const, glasses: 'round' as const },
  { label: 'Óculos Escuros', personas: 'sunglasses' as const, micah: 'eyesShadow' as const, glasses: 'square' as const },
]

export const STUDIO_MOUTHS = [
  { label: 'Confiante', personas: 'smirk' as const, micah: 'smirk' as const },
  { label: 'Sorriso Leve', personas: 'smile' as const, micah: 'smile' as const },
  { label: 'Sorriso Aberto', personas: 'bigSmile' as const, micah: 'laughing' as const },
  { label: 'Sério / Intenso', personas: 'frown' as const, micah: 'frown' as const },
  { label: 'Elegante', personas: 'lips' as const, micah: 'pucker' as const },
]

export const STUDIO_BEARDS = [
  { label: 'Sem Barba', personas: null, micah: null },
  { label: 'Barba Cheia', personas: 'beardMustache' as const, micah: 'beard' as const },
  { label: 'Por Fazer', personas: 'shadow' as const, micah: 'scruff' as const },
  { label: 'Cavanhaque', personas: 'goatee' as const, micah: 'scruff' as const },
  { label: 'Bigode Clássico', personas: 'walrus' as const, micah: 'beard' as const },
  { label: 'Barba Curta', personas: 'pyramid' as const, micah: 'scruff' as const },
  { label: 'Mosqueteiro', personas: 'soulPatch' as const, micah: 'scruff' as const },
]

export const STUDIO_OUTFITS = [
  { label: 'Terno Executivo', personas: 'squared' as const, micah: 'collared' as const },
  { label: 'Blazer Moderno', personas: 'rounded' as const, micah: 'open' as const },
  { label: 'Agasalho Técnico', personas: 'checkered' as const, micah: 'crew' as const },
  { label: 'Polo de Campo', personas: 'small' as const, micah: 'collared' as const },
]

export const MANAGER_ARCHETYPES: ManagerArchetype[] = [
  {
    id: 0,
    label: 'Estrategista Tático',
    shortLabel: 'Estrategista',
    desc: 'Obsessão por organização tática, posse de bola e leitura de jogo.',
    stats: { tat: 92, ges: 76, bas: 78, neg: 74 },
  },
  {
    id: 1,
    label: 'Gestor de Vestiário',
    shortLabel: 'Líder',
    desc: 'Extrai o máximo do elenco em jogos decisivos e mantém a moral no topo.',
    stats: { tat: 78, ges: 94, bas: 80, neg: 78 },
  },
  {
    id: 2,
    label: 'Formador de Joias',
    shortLabel: 'Formador',
    desc: 'Especialista em lapidar jovens da base e valorizar promessas.',
    stats: { tat: 80, ges: 82, bas: 95, neg: 75 },
  },
  {
    id: 3,
    label: 'Mestre de Mercado',
    shortLabel: 'Negociador',
    desc: 'Olho clínico para oportunidades de transferência e finanças saudáveis.',
    stats: { tat: 76, ges: 78, bas: 74, neg: 94 },
  },
]

export const STUDIO_QUICK_PRESETS: { label: string; config: Partial<StudioCharacterConfig> }[] = [
  {
    label: 'Tático Moderno',
    config: { style: 0, skin: 2, hair: 1, hairColor: 0, eyes: 0, mouth: 0, beard: 2, outfit: 0, outfitColor: 0 },
  },
  {
    label: 'Treinadora Pro',
    config: { style: 0, skin: 1, hair: 8, hairColor: 1, eyes: 1, mouth: 1, beard: 0, outfit: 1, outfitColor: 3 },
  },
  {
    label: 'Comandante Veterano',
    config: { style: 0, skin: 2, hair: 4, hairColor: 5, eyes: 2, mouth: 3, beard: 1, outfit: 0, outfitColor: 1 },
  },
  {
    label: 'Visionária Editorial',
    config: { style: 1, skin: 4, hair: 10, hairColor: 0, eyes: 3, mouth: 0, beard: 0, outfit: 0, outfitColor: 4 },
  },
]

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
    code: 'e',
    label: 'Esmeralda Pro',
    ringClass: 'ring-emerald-400/70',
    cardGradient: 'from-emerald-950 via-[#0B1220] to-[#070B14] border-emerald-400/50',
    accentText: 'text-emerald-400',
    swatch: '#10B981',
  },
  {
    id: 'gold',
    code: 'g',
    label: 'Ouro Lendário',
    ringClass: 'ring-amber-400/75',
    cardGradient: 'from-amber-950/90 via-[#12101A] to-[#070B14] border-amber-400/60',
    accentText: 'text-amber-300',
    swatch: '#F59E0B',
  },
  {
    id: 'obsidian',
    code: 'o',
    label: 'Obsidiana Carbono',
    ringClass: 'ring-slate-300/60',
    cardGradient: 'from-slate-800/90 via-[#0C101A] to-[#05070D] border-white/25',
    accentText: 'text-slate-200',
    swatch: '#94A3B8',
  },
  {
    id: 'crimson',
    code: 'c',
    label: 'Rubi Clássico',
    ringClass: 'ring-rose-500/70',
    cardGradient: 'from-rose-950/90 via-[#120C14] to-[#070B14] border-rose-500/50',
    accentText: 'text-rose-400',
    swatch: '#F43F5E',
  },
]

export const CUSTOM_AVATAR_STORAGE_KEY = 'onze_manager_custom_photo'

const HEX_CHARS = '0123456789abcdef'

function toHexChar(n: number, max: number): string {
  const clamped = Math.max(0, Math.min(max, Math.floor(n)))
  return HEX_CHARS[clamped] || '0'
}

function fromHexChar(ch: string | undefined, max: number, fallback = 0): number {
  if (!ch) return fallback
  const idx = HEX_CHARS.indexOf(ch.toLowerCase())
  if (idx < 0 || idx > max) return fallback
  return idx
}

export function encodeStudioConfig(c: StudioCharacterConfig): string {
  const frameObj = LICENSE_FRAMES.find((f) => f.id === c.frame) || LICENSE_FRAMES[0]
  const payload = [
    toHexChar(c.style, 1),
    toHexChar(c.skin, STUDIO_SKIN_TONES.length - 1),
    toHexChar(c.hair, STUDIO_HAIRS.length - 1),
    toHexChar(c.hairColor, STUDIO_HAIR_COLORS.length - 1),
    toHexChar(c.eyes, STUDIO_EYES.length - 1),
    toHexChar(c.mouth, STUDIO_MOUTHS.length - 1),
    toHexChar(c.beard, STUDIO_BEARDS.length - 1),
    toHexChar(c.outfit, STUDIO_OUTFITS.length - 1),
    toHexChar(c.outfitColor, STUDIO_OUTFIT_COLORS.length - 1),
  ].join('')
  return `st:${payload}:${frameObj.code}:${toHexChar(c.archetype, MANAGER_ARCHETYPES.length - 1)}`
}

export function decodeStudioConfig(key: string): StudioCharacterConfig | null {
  if (!key.startsWith('st:')) return null
  const parts = key.split(':')
  const p = parts[1] || ''
  if (p.length < 9) return null
  const frameObj = LICENSE_FRAMES.find((f) => f.code === parts[2]) || LICENSE_FRAMES[0]
  return {
    style: (fromHexChar(p[0], 1, 0) as 0 | 1),
    skin: fromHexChar(p[1], STUDIO_SKIN_TONES.length - 1, 2),
    hair: fromHexChar(p[2], STUDIO_HAIRS.length - 1, 0),
    hairColor: fromHexChar(p[3], STUDIO_HAIR_COLORS.length - 1, 0),
    eyes: fromHexChar(p[4], STUDIO_EYES.length - 1, 0),
    mouth: fromHexChar(p[5], STUDIO_MOUTHS.length - 1, 0),
    beard: fromHexChar(p[6], STUDIO_BEARDS.length - 1, 0),
    outfit: fromHexChar(p[7], STUDIO_OUTFITS.length - 1, 0),
    outfitColor: fromHexChar(p[8], STUDIO_OUTFIT_COLORS.length - 1, 0),
    frame: frameObj.id,
    archetype: fromHexChar(parts[3], MANAGER_ARCHETYPES.length - 1, 0),
  }
}

export function randomizeStudioConfig(current: StudioCharacterConfig): StudioCharacterConfig {
  const rand = (max: number) => Math.floor(Math.random() * max)
  const hair = rand(STUDIO_HAIRS.length)
  // Avoid beard on clearly long/bob feminine hairstyles by default during randomizer
  const likelyFemaleHair = hair >= 7 && hair <= 11
  return {
    ...current,
    skin: rand(STUDIO_SKIN_TONES.length),
    hair,
    hairColor: rand(STUDIO_HAIR_COLORS.length - 1),
    eyes: rand(STUDIO_EYES.length),
    mouth: rand(STUDIO_MOUTHS.length),
    beard: likelyFemaleHair ? 0 : rand(STUDIO_BEARDS.length),
    outfit: rand(STUDIO_OUTFITS.length),
    outfitColor: rand(STUDIO_OUTFIT_COLORS.length),
  }
}

export function generateStudioAvatarDataUri(config: StudioCharacterConfig): string {
  const skin = STUDIO_SKIN_TONES[config.skin] || STUDIO_SKIN_TONES[2]
  const hair = STUDIO_HAIRS[config.hair] || STUDIO_HAIRS[0]
  const hairColor = STUDIO_HAIR_COLORS[config.hairColor] || STUDIO_HAIR_COLORS[0]
  const eyes = STUDIO_EYES[config.eyes] || STUDIO_EYES[0]
  const mouth = STUDIO_MOUTHS[config.mouth] || STUDIO_MOUTHS[0]
  const beard = STUDIO_BEARDS[config.beard] || STUDIO_BEARDS[0]
  const outfit = STUDIO_OUTFITS[config.outfit] || STUDIO_OUTFITS[0]
  const outfitColor = STUDIO_OUTFIT_COLORS[config.outfitColor] || STUDIO_OUTFIT_COLORS[0]

  const bgGradient =
    config.frame === 'gold'
      ? ['1c1917', '451a03']
      : config.frame === 'crimson'
      ? ['180b12', '4c0519']
      : config.frame === 'obsidian'
      ? ['090d16', '1e293b']
      : ['071411', '064e3b']

  if (config.style === 1) {
    return createAvatar(micah, {
      seed: 'onze-manager',
      size: 256,
      backgroundColor: bgGradient,
      backgroundType: ['gradientLinear'],
      backgroundRotation: [160],
      baseColor: [skin.hex],
      hair: [hair.micah],
      hairProbability: hair.personas === 'bald' ? 0 : 100,
      hairColor: [hairColor.hex],
      eyes: [eyes.micah],
      eyebrows: ['up'],
      eyebrowsColor: [hairColor.hex],
      mouth: [mouth.micah],
      facialHair: beard.micah ? [beard.micah] : undefined,
      facialHairProbability: beard.micah ? 100 : 0,
      facialHairColor: [hairColor.hex],
      glasses: eyes.glasses ? [eyes.glasses] : undefined,
      glassesProbability: eyes.glasses ? 100 : 0,
      glassesColor: ['0f172a'],
      shirt: [outfit.micah],
      shirtColor: [outfitColor.hex],
      earringsProbability: 0,
    }).toDataUri()
  }

  return createAvatar(personas, {
    seed: 'onze-manager',
    size: 256,
    backgroundColor: bgGradient,
    backgroundType: ['gradientLinear'],
    backgroundRotation: [160],
    skinColor: [skin.hex],
    hair: [hair.personas],
    hairColor: [hairColor.hex],
    eyes: [eyes.personas],
    mouth: [mouth.personas],
    facialHair: beard.personas ? [beard.personas] : undefined,
    facialHairProbability: beard.personas ? 100 : 0,
    body: [outfit.personas],
    clothingColor: [outfitColor.hex],
    nose: ['mediumRound'],
  }).toDataUri()
}

export function encodeProAvatarKey(portraitId: string, frameId: LicenseFrame['id']): string {
  return `pro:${portraitId}:${frameId}`
}

export function decodeProAvatarKey(key?: string | null): {
  mode: 'studio' | 'portrait' | 'custom'
  portraitId: string
  studioConfig: StudioCharacterConfig | null
  frame: LicenseFrame
  archetype: ManagerArchetype
  imageUrl: string | null
  isCustom: boolean
} {
  if (key && key.startsWith('st:')) {
    const studioConfig = decodeStudioConfig(key)
    if (studioConfig) {
      const frame = LICENSE_FRAMES.find((f) => f.id === studioConfig.frame) || LICENSE_FRAMES[0]
      const archetype = MANAGER_ARCHETYPES[studioConfig.archetype] || MANAGER_ARCHETYPES[0]
      return {
        mode: 'studio',
        portraitId: 'studio',
        studioConfig,
        frame,
        archetype,
        imageUrl: generateStudioAvatarDataUri(studioConfig),
        isCustom: false,
      }
    }
  }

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
    return {
      mode: 'custom',
      portraitId: 'custom',
      studioConfig: null,
      frame,
      archetype: MANAGER_ARCHETYPES[0],
      imageUrl: null,
      isCustom: true,
    }
  }
  const preset = MANAGER_PORTRAITS.find((p) => p.id === portraitId) || MANAGER_PORTRAITS[2]
  return {
    mode: 'portrait',
    portraitId: preset.id,
    studioConfig: null,
    frame,
    archetype: MANAGER_ARCHETYPES[0],
    imageUrl: preset.imageUrl,
    isCustom: false,
  }
}
