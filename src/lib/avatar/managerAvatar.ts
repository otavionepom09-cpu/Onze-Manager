/**
 * Onze Manager 3D Studio — Identidade Visual 3D Realista (Malhas CC0 GLB) + Foto Própria.
 * Codificação compacta em `managers.avatar_key` (máx. 32 chars, ZERO migração SQL):
 *  1) Manager 3D Customizado: "m3:<G><skin><hair><hcol><beard><gl><top><tcol><bot><bcol><shoe><scol>:<frame>:<arch>" (19 chars)
 *  2) Foto Própria do Usuário: "pro:custom:<frame>"
 */

import { createAvatar } from '@dicebear/core'
import * as personas from '@dicebear/personas'

export type ManagerGender = 'M' | 'F'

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

export interface Manager3DConfig {
  gender: ManagerGender
  skin: number // 0..5
  hair: number // índice específico do gênero
  hairColor: number // 0..7
  beard: number // 0..4 (somente masculino; 0 quando feminino)
  glasses: number // 0..2
  top: number // índice específico do gênero
  topColor: number // 0..5
  bottom: number // índice específico do gênero
  bottomColor: number // 0..4
  shoes: number // índice específico do gênero
  shoesColor: number // 0..3
  frame: LicenseFrame['id']
  archetype: number // 0..3
}

export const DEFAULT_MANAGER_3D_CONFIG: Manager3DConfig = {
  gender: 'M',
  skin: 2,
  hair: 0,
  hairColor: 0,
  beard: 0,
  glasses: 0,
  top: 0,
  topColor: 0,
  bottom: 0,
  bottomColor: 0,
  shoes: 0,
  shoesColor: 0,
  frame: 'emerald',
  archetype: 0,
}

export const SKIN_TONES = [
  { label: 'Claro', hex: 'f3d4be' },
  { label: 'Pêssego', hex: 'e6b896' },
  { label: 'Moreno Claro', hex: 'cf956a' },
  { label: 'Moreno', hex: 'af6f45' },
  { label: 'Pardo Escuro', hex: '844c2c' },
  { label: 'Retinto', hex: '56311d' },
]

export const HAIR_COLORS = [
  { label: 'Preto', hex: '1b1817' },
  { label: 'Castanho Escuro', hex: '3d2517' },
  { label: 'Castanho Claro', hex: '784a29' },
  { label: 'Loiro', hex: 'c7984b' },
  { label: 'Ruivo', hex: '9a3412' },
  { label: 'Grisalho', hex: '7c828d' },
  { label: 'Platinado', hex: 'd4d7de' },
  { label: 'Castanho Acobreado', hex: '6d2e24' },
]

export const TOP_COLORS = [
  { label: 'Preto Ônix', hex: '181d27' },
  { label: 'Azul Marinho', hex: '1d3557' },
  { label: 'Grafite', hex: '3f4a59' },
  { label: 'Verde Onze', hex: '065f46' },
  { label: 'Bordô', hex: '701a2a' },
  { label: 'Branco Neve', hex: 'e5e7eb' },
]

export const BOTTOM_COLORS = [
  { label: 'Preto', hex: '141820' },
  { label: 'Azul Marinho', hex: '1a2d4a' },
  { label: 'Grafite', hex: '333d4b' },
  { label: 'Cáqui / Bege', hex: 'a69076' },
  { label: 'Cinza Claro', hex: '6b7280' },
]

export const SHOES_COLORS = [
  { label: 'Preto', hex: '16171d' },
  { label: 'Marrom Couro', hex: '5c341f' },
  { label: 'Branco Pro', hex: 'e5e7eb' },
  { label: 'Esmeralda Sport', hex: '047857' },
]

export interface HairOption {
  label: string
  glbPath: string | null
  personasHair:
    | 'shortCombover'
    | 'fade'
    | 'buzzcut'
    | 'bald'
    | 'curlyHighTop'
    | 'curly'
    | 'long'
    | 'bobCut'
    | 'bobBangs'
    | 'straightBun'
    | 'extraLong'
}

export const MALE_HAIRS: HairOption[] = [
  { label: 'Social Curto', glbPath: '/models/hair_short02.glb', personasHair: 'shortCombover' },
  { label: 'Curto Alinhado', glbPath: '/models/hair_short04.glb', personasHair: 'fade' },
  { label: 'Careca', glbPath: null, personasHair: 'bald' },
  { label: 'Afro / Cacheado', glbPath: '/models/hair_afro01.glb', personasHair: 'curlyHighTop' },
  { label: 'Médio Solto', glbPath: '/models/hair_bob02.glb', personasHair: 'curly' },
]

export const FEMALE_HAIRS: HairOption[] = [
  { label: 'Longo Liso', glbPath: '/models/hair_long01.glb', personasHair: 'long' },
  { label: 'Chanel Moderno', glbPath: '/models/hair_bob02.glb', personasHair: 'bobCut' },
  { label: 'Chanel Longo', glbPath: '/models/hair_bob01.glb', personasHair: 'extraLong' },
  { label: 'Rabo de Cavalo', glbPath: '/models/hair_ponytail01.glb', personasHair: 'straightBun' },
  { label: 'Trança Elegante', glbPath: '/models/hair_braid01.glb', personasHair: 'straightBun' },
  { label: 'Afro Volumoso', glbPath: '/models/hair_afro01.glb', personasHair: 'curly' },
  { label: 'Curto Pixie', glbPath: '/models/hair_short04.glb', personasHair: 'bobBangs' },
]

export const MALE_BEARDS = [
  { label: 'Sem Barba', meshType: 'none' as const, personasBeard: null },
  { label: 'Barba Aparada', meshType: 'short' as const, personasBeard: 'pyramid' as const },
  { label: 'Barba Cheia', meshType: 'full' as const, personasBeard: 'beardMustache' as const },
  { label: 'Cavanhaque', meshType: 'goatee' as const, personasBeard: 'goatee' as const },
  { label: 'Bigode Clássico', meshType: 'mustache' as const, personasBeard: 'walrus' as const },
]

export const GLASSES_OPTIONS = [
  { label: 'Sem Óculos', meshType: 'none' as const, personasEyes: 'open' as const },
  { label: 'Óculos de Grau', meshType: 'reading' as const, personasEyes: 'glasses' as const },
  { label: 'Óculos Escuros', meshType: 'sunglasses' as const, personasEyes: 'sunglasses' as const },
]

export interface ClothingOption {
  label: string
  glbPath: string
  underLayerGlb?: string
}

export const MALE_TOPS: ClothingOption[] = [
  { label: 'Blazer Executivo', glbPath: '/models/clothing_jacket.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Camisa Social', glbPath: '/models/clothing_shirt.glb' },
  { label: 'Sobretudo Técnico', glbPath: '/models/clothing_trenchcoat.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Agasalho / Moletom', glbPath: '/models/clothing_hoodie.glb' },
  { label: 'Camiseta de Treino', glbPath: '/models/clothing_tshirt.glb' },
]

export const FEMALE_TOPS: ClothingOption[] = [
  { label: 'Blazer Alfaiataria', glbPath: '/models/clothing_jacket.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Camisa Executiva', glbPath: '/models/clothing_shirt.glb' },
  { label: 'Sobretudo Elegante', glbPath: '/models/clothing_trenchcoat.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Moletom Técnico', glbPath: '/models/clothing_hoodie.glb' },
  { label: 'Blusa Esportiva', glbPath: '/models/clothing_tshirt.glb' },
]

export const MALE_BOTTOMS: ClothingOption[] = [
  { label: 'Calça Social', glbPath: '/models/clothing_jeans.glb' },
  { label: 'Bermuda de Treino', glbPath: '/models/clothing_shorts.glb' },
]

export const FEMALE_BOTTOMS: ClothingOption[] = [
  { label: 'Calça Alfaiataria', glbPath: '/models/clothing_jeans.glb' },
  { label: 'Saia Executiva', glbPath: '/models/clothing_skirt.glb' },
  { label: 'Bermuda Esportiva', glbPath: '/models/clothing_shorts.glb' },
]

export const MALE_SHOES: ClothingOption[] = [
  { label: 'Sapato / Tênis Pro', glbPath: '/models/clothing_shoes.glb' },
  { label: 'Bota Executiva', glbPath: '/models/clothing_boots.glb' },
]

export const FEMALE_SHOES: ClothingOption[] = [
  { label: 'Sapato / Tênis Pro', glbPath: '/models/clothing_shoes.glb' },
  { label: 'Bota Curta Social', glbPath: '/models/clothing_boots.glb' },
]

export function getGenderOptions(gender: ManagerGender) {
  return gender === 'F'
    ? {
        hairs: FEMALE_HAIRS,
        tops: FEMALE_TOPS,
        bottoms: FEMALE_BOTTOMS,
        shoes: FEMALE_SHOES,
      }
    : {
        hairs: MALE_HAIRS,
        tops: MALE_TOPS,
        bottoms: MALE_BOTTOMS,
        shoes: MALE_SHOES,
      }
}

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

/**
 * Perfil físico e de morph targets derivado dinamicamente da idade (20 a 80 anos).
 * Controla diretamente `age_old`, `muscle_max`, `weight_max` e grisalho natural no GLB real.
 */
export function getAgeVisualProfile(rawAge: number) {
  const age = Math.max(20, Math.min(80, Number.isFinite(rawAge) ? rawAge : 35))
  const t = (age - 20) / 60 // 0.0 em 20 anos -> 1.0 em 80 anos

  let stageLabel = 'Porte Atlético'
  if (age >= 60) stageLabel = 'Lenda Veterana'
  else if (age >= 48) stageLabel = 'Porte Experiente'
  else if (age >= 33) stageLabel = 'Auge Profissional'

  const ageOldMorph = Math.max(0, Math.min(0.95, (age - 28) / 50))
  const muscleMorph = Math.max(0, 0.42 * (1 - t * 1.35))
  const weightMorph = Math.max(0, Math.min(0.38, (age - 34) / 110))
  const grayBlend = age <= 45 ? 0 : Math.min(0.88, ((age - 45) / 30) * 0.88)

  return {
    age,
    stageLabel,
    ageOldMorph,
    muscleMorph,
    weightMorph,
    grayBlend,
  }
}

export function blendHexColor(hexA: string, hexB: string, ratio: number): string {
  const r = Math.max(0, Math.min(1, ratio))
  const a = parseInt(hexA.replace('#', ''), 16)
  const b = parseInt(hexB.replace('#', ''), 16)
  const ar = (a >> 16) & 255
  const ag = (a >> 8) & 255
  const ab = a & 255
  const br = (b >> 16) & 255
  const bg = (b >> 8) & 255
  const bb = b & 255
  const rr = Math.round(ar + (br - ar) * r)
  const rg = Math.round(ag + (bg - ag) * r)
  const rb = Math.round(ab + (bb - ab) * r)
  return ((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)
}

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

export function encodeManager3DConfig(c: Manager3DConfig): string {
  const frameObj = LICENSE_FRAMES.find((f) => f.id === c.frame) || LICENSE_FRAMES[0]
  const gOpts = getGenderOptions(c.gender)
  const payload = [
    c.gender === 'F' ? 'F' : 'M',
    toHexChar(c.skin, SKIN_TONES.length - 1),
    toHexChar(c.hair, gOpts.hairs.length - 1),
    toHexChar(c.hairColor, HAIR_COLORS.length - 1),
    toHexChar(c.gender === 'F' ? 0 : c.beard, MALE_BEARDS.length - 1),
    toHexChar(c.glasses, GLASSES_OPTIONS.length - 1),
    toHexChar(c.top, gOpts.tops.length - 1),
    toHexChar(c.topColor, TOP_COLORS.length - 1),
    toHexChar(c.bottom, gOpts.bottoms.length - 1),
    toHexChar(c.bottomColor, BOTTOM_COLORS.length - 1),
    toHexChar(c.shoes, gOpts.shoes.length - 1),
    toHexChar(c.shoesColor, SHOES_COLORS.length - 1),
  ].join('')
  return `m3:${payload}:${frameObj.code}:${toHexChar(c.archetype, MANAGER_ARCHETYPES.length - 1)}`
}

export function decodeManager3DConfig(key: string): Manager3DConfig | null {
  if (!key.startsWith('m3:')) return null
  const parts = key.split(':')
  const p = parts[1] || ''
  if (p.length < 12) return null
  const gender: ManagerGender = p[0] === 'F' ? 'F' : 'M'
  const gOpts = getGenderOptions(gender)
  const frameObj = LICENSE_FRAMES.find((f) => f.code === parts[2]) || LICENSE_FRAMES[0]
  return {
    gender,
    skin: fromHexChar(p[1], SKIN_TONES.length - 1, 2),
    hair: fromHexChar(p[2], gOpts.hairs.length - 1, 0),
    hairColor: fromHexChar(p[3], HAIR_COLORS.length - 1, 0),
    beard: gender === 'F' ? 0 : fromHexChar(p[4], MALE_BEARDS.length - 1, 0),
    glasses: fromHexChar(p[5], GLASSES_OPTIONS.length - 1, 0),
    top: fromHexChar(p[6], gOpts.tops.length - 1, 0),
    topColor: fromHexChar(p[7], TOP_COLORS.length - 1, 0),
    bottom: fromHexChar(p[8], gOpts.bottoms.length - 1, 0),
    bottomColor: fromHexChar(p[9], BOTTOM_COLORS.length - 1, 0),
    shoes: fromHexChar(p[10], gOpts.shoes.length - 1, 0),
    shoesColor: fromHexChar(p[11], SHOES_COLORS.length - 1, 0),
    frame: frameObj.id,
    archetype: fromHexChar(parts[3], MANAGER_ARCHETYPES.length - 1, 0),
  }
}

export function randomizeManager3DConfig(current: Manager3DConfig): Manager3DConfig {
  const rand = (max: number) => Math.floor(Math.random() * max)
  const gOpts = getGenderOptions(current.gender)
  return {
    ...current,
    skin: rand(SKIN_TONES.length),
    hair: rand(gOpts.hairs.length),
    hairColor: rand(HAIR_COLORS.length),
    beard: current.gender === 'F' ? 0 : rand(MALE_BEARDS.length),
    glasses: rand(GLASSES_OPTIONS.length),
    top: rand(gOpts.tops.length),
    topColor: rand(TOP_COLORS.length),
    bottom: rand(gOpts.bottoms.length),
    bottomColor: rand(BOTTOM_COLORS.length),
    shoes: rand(gOpts.shoes.length),
    shoesColor: rand(SHOES_COLORS.length),
  }
}

export function generate2DAvatarFrom3D(config: Manager3DConfig, age = 35): string {
  const skin = SKIN_TONES[config.skin] || SKIN_TONES[2]
  const gOpts = getGenderOptions(config.gender)
  const hair = gOpts.hairs[config.hair] || gOpts.hairs[0]
  const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
  const ageProfile = getAgeVisualProfile(age)
  const effectiveHairHex =
    ageProfile.grayBlend > 0 ? blendHexColor(rawHairHex, 'cfd4dc', ageProfile.grayBlend) : rawHairHex
  const beard = config.gender === 'M' ? MALE_BEARDS[config.beard] || MALE_BEARDS[0] : MALE_BEARDS[0]
  const glasses = GLASSES_OPTIONS[config.glasses] || GLASSES_OPTIONS[0]
  const topColor = TOP_COLORS[config.topColor] || TOP_COLORS[0]

  const bgGradient =
    config.frame === 'gold'
      ? ['1c1917', '451a03']
      : config.frame === 'crimson'
      ? ['180b12', '4c0519']
      : config.frame === 'obsidian'
      ? ['090d16', '1e293b']
      : ['071411', '064e3b']

  return createAvatar(personas, {
    seed: `onze-${config.gender}`,
    size: 256,
    backgroundColor: bgGradient,
    backgroundType: ['gradientLinear'],
    backgroundRotation: [160],
    skinColor: [skin.hex],
    hair: [hair.personasHair],
    hairColor: [effectiveHairHex],
    eyes: [glasses.personasEyes],
    mouth: [config.gender === 'F' ? 'smile' : 'smirk'],
    facialHair: beard.personasBeard ? [beard.personasBeard] : undefined,
    facialHairProbability: beard.personasBeard ? 100 : 0,
    body: [config.top === 3 ? 'checkered' : config.gender === 'F' ? 'rounded' : 'squared'],
    clothingColor: [topColor.hex],
    nose: ['mediumRound'],
  }).toDataUri()
}

export function encodeProAvatarKey(portraitId: string, frameId: LicenseFrame['id']): string {
  return `pro:${portraitId}:${frameId}`
}

export function decodeProAvatarKey(key?: string | null): {
  mode: '3d' | 'custom'
  manager3D: Manager3DConfig
  frame: LicenseFrame
  archetype: ManagerArchetype
  imageUrl: string | null
  isCustom: boolean
} {
  if (key && key.startsWith('m3:')) {
    const decoded3D = decodeManager3DConfig(key)
    if (decoded3D) {
      const frame = LICENSE_FRAMES.find((f) => f.id === decoded3D.frame) || LICENSE_FRAMES[0]
      const archetype = MANAGER_ARCHETYPES[decoded3D.archetype] || MANAGER_ARCHETYPES[0]
      return {
        mode: '3d',
        manager3D: decoded3D,
        frame,
        archetype,
        imageUrl: generate2DAvatarFrom3D(decoded3D),
        isCustom: false,
      }
    }
  }

  let frameId: LicenseFrame['id'] = 'emerald'
  if (key && key.startsWith('pro:')) {
    const parts = key.split(':')
    if (parts[2] && LICENSE_FRAMES.some((f) => f.id === parts[2])) {
      frameId = parts[2] as LicenseFrame['id']
    }
    if (parts[1] === 'custom') {
      const frame = LICENSE_FRAMES.find((f) => f.id === frameId) || LICENSE_FRAMES[0]
      return {
        mode: 'custom',
        manager3D: DEFAULT_MANAGER_3D_CONFIG,
        frame,
        archetype: MANAGER_ARCHETYPES[0],
        imageUrl: null,
        isCustom: true,
      }
    }
  }

  const frame = LICENSE_FRAMES.find((f) => f.id === frameId) || LICENSE_FRAMES[0]
  return {
    mode: '3d',
    manager3D: { ...DEFAULT_MANAGER_3D_CONFIG, frame: frame.id },
    frame,
    archetype: MANAGER_ARCHETYPES[0],
    imageUrl: generate2DAvatarFrom3D({ ...DEFAULT_MANAGER_3D_CONFIG, frame: frame.id }),
    isCustom: false,
  }
}
