/**
 * Onze Manager 3D Studio — Identidade Visual 3D de Corpo Completo + Foto Própria.
 * Codificação compacta em `managers.avatar_key` (máx. 32 chars, ZERO migração SQL):
 *  1) Manager 3D Customizado: "m3:<G><skin><hair><hcol><beard><gl><top><tcol><bot><bcol><shoe><scol>:<frame>:<arch>" (19 chars)
 *  2) Foto Própria do Usuário: "pro:custom:<frame>"
 *  (Mantém retrocompatibilidade com saves antigos "st:..." e "pro:<1..8>:...")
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
  hair: number // 0..7 (índice específico do gênero!)
  hairColor: number // 0..7
  beard: number // 0..5 (somente masculino; 0 quando feminino)
  glasses: number // 0..2
  top: number // 0..4 (índice específico do gênero!)
  topColor: number // 0..5
  bottom: number // 0..3 (índice específico do gênero!)
  bottomColor: number // 0..4
  shoes: number // 0..3 (índice específico do gênero!)
  shoesColor: number // 0..3
  frame: LicenseFrame['id']
  archetype: number // 0..3
}

export const DEFAULT_MANAGER_3D_CONFIG: Manager3DConfig = {
  gender: 'M',
  skin: 2,
  hair: 0,
  hairColor: 0,
  beard: 1,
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
  { label: 'Claro', hex: 'f3d2bc' },
  { label: 'Pêssego', hex: 'e5b694' },
  { label: 'Moreno Claro', hex: 'd0966b' },
  { label: 'Moreno', hex: 'b27248' },
  { label: 'Pardo Escuro', hex: '874e2d' },
  { label: 'Retinto', hex: '58321e' },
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
  { label: 'Preto Ônix', hex: '141821' },
  { label: 'Azul Marinho', hex: '1b3152' },
  { label: 'Grafite', hex: '374151' },
  { label: 'Verde Onze', hex: '065f46' },
  { label: 'Bordô', hex: '701a2a' },
  { label: 'Branco Neve', hex: 'e5e7eb' },
]

export const BOTTOM_COLORS = [
  { label: 'Preto', hex: '12151c' },
  { label: 'Azul Marinho', hex: '182945' },
  { label: 'Grafite', hex: '2e3744' },
  { label: 'Cáqui / Bege', hex: 'a69076' },
  { label: 'Cinza Claro', hex: '6b7280' },
]

export const SHOES_COLORS = [
  { label: 'Preto', hex: '141418' },
  { label: 'Marrom Couro', hex: '5c341f' },
  { label: 'Branco Pro', hex: 'e5e7eb' },
  { label: 'Esmeralda Sport', hex: '047857' },
]

export interface HairOption {
  label: string
  meshType: 'short' | 'fade' | 'buzz' | 'bald' | 'receding' | 'curly' | 'slick' | 'medium' | 'long' | 'bob' | 'bun' | 'ponytail' | 'wavy' | 'pixie'
  personasHair: 'shortCombover' | 'fade' | 'buzzcut' | 'bald' | 'balding' | 'curlyHighTop' | 'curly' | 'long' | 'bobCut' | 'bobBangs' | 'straightBun' | 'extraLong' | 'sideShave'
}

export const MALE_HAIRS: HairOption[] = [
  { label: 'Social Clássico', meshType: 'short', personasHair: 'shortCombover' },
  { label: 'Degradê Moderno', meshType: 'fade', personasHair: 'fade' },
  { label: 'Penteado p/ Trás', meshType: 'slick', personasHair: 'shortCombover' },
  { label: 'Raspado Militar', meshType: 'buzz', personasHair: 'buzzcut' },
  { label: 'Careca', meshType: 'bald', personasHair: 'bald' },
  { label: 'Entradas Clássicas', meshType: 'receding', personasHair: 'balding' },
  { label: 'Cacheado Curto', meshType: 'curly', personasHair: 'curlyHighTop' },
  { label: 'Médio Solto', meshType: 'medium', personasHair: 'curly' },
]

export const FEMALE_HAIRS: HairOption[] = [
  { label: 'Longo Liso', meshType: 'long', personasHair: 'long' },
  { label: 'Chanel Moderno', meshType: 'bob', personasHair: 'bobCut' },
  { label: 'Coque Executivo', meshType: 'bun', personasHair: 'straightBun' },
  { label: 'Rabo de Cavalo', meshType: 'ponytail', personasHair: 'straightBun' },
  { label: 'Ondulado nos Ombros', meshType: 'wavy', personasHair: 'extraLong' },
  { label: 'Cacheado Volumoso', meshType: 'curly', personasHair: 'curly' },
  { label: 'Curto Pixie', meshType: 'pixie', personasHair: 'bobBangs' },
  { label: 'Lateral Estilizada', meshType: 'fade', personasHair: 'sideShave' },
]

export const MALE_BEARDS = [
  { label: 'Sem Barba', meshType: 'none' as const, personasBeard: null },
  { label: 'Barba Cheia', meshType: 'full' as const, personasBeard: 'beardMustache' as const },
  { label: 'Por Fazer', meshType: 'stubble' as const, personasBeard: 'shadow' as const },
  { label: 'Cavanhaque', meshType: 'goatee' as const, personasBeard: 'goatee' as const },
  { label: 'Bigode Clássico', meshType: 'mustache' as const, personasBeard: 'walrus' as const },
  { label: 'Barba Aparada', meshType: 'short' as const, personasBeard: 'pyramid' as const },
]

export const GLASSES_OPTIONS = [
  { label: 'Sem Óculos', meshType: 'none' as const, personasEyes: 'open' as const },
  { label: 'Óculos de Grau', meshType: 'reading' as const, personasEyes: 'glasses' as const },
  { label: 'Óculos Escuros', meshType: 'sunglasses' as const, personasEyes: 'sunglasses' as const },
]

export interface ClothingOption {
  label: string
  styleType: string
}

export const MALE_TOPS: ClothingOption[] = [
  { label: 'Terno & Gravata', styleType: 'suit' },
  { label: 'Blazer & Camisa', styleType: 'blazer' },
  { label: 'Agasalho Técnico', styleType: 'tracksuit' },
  { label: 'Polo de Treino', styleType: 'polo' },
  { label: 'Suéter Gola Alta', styleType: 'turtleneck' },
]

export const FEMALE_TOPS: ClothingOption[] = [
  { label: 'Blazer Alfaiataria', styleType: 'blazer' },
  { label: 'Terno Feminino', styleType: 'suit' },
  { label: 'Jaqueta Técnica Pro', styleType: 'tracksuit' },
  { label: 'Polo Esportiva', styleType: 'polo' },
  { label: 'Tricô Gola Alta', styleType: 'turtleneck' },
]

export const MALE_BOTTOMS: ClothingOption[] = [
  { label: 'Calça Social', styleType: 'trousers' },
  { label: 'Calça Chino', styleType: 'chino' },
  { label: 'Calça de Agasalho', styleType: 'trackpants' },
  { label: 'Bermuda de Treino', styleType: 'shorts' },
]

export const FEMALE_BOTTOMS: ClothingOption[] = [
  { label: 'Calça Alfaiataria', styleType: 'trousers' },
  { label: 'Saia Lápis Executiva', styleType: 'skirt' },
  { label: 'Calça Jogger Pro', styleType: 'trackpants' },
  { label: 'Calça Slim Social', styleType: 'chino' },
]

export const MALE_SHOES: ClothingOption[] = [
  { label: 'Sapato Social Oxford', styleType: 'dress' },
  { label: 'Tênis Esportivo Pro', styleType: 'sneaker' },
  { label: 'Sapatênis Executivo', styleType: 'loafer' },
  { label: 'Chuteira Society', styleType: 'cleat' },
]

export const FEMALE_SHOES: ClothingOption[] = [
  { label: 'Scarpin / Salto Baixo', styleType: 'heel' },
  { label: 'Tênis Esportivo Pro', styleType: 'sneaker' },
  { label: 'Mocassim Executivo', styleType: 'loafer' },
  { label: 'Bota Curta Social', styleType: 'boot' },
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
 * Perfil físico e visual derivado dinamicamente da idade (20 a 80 anos).
 * Altera postura, porte do tronco, maturidade e grisalho natural no modelo 3D.
 */
export function getAgeVisualProfile(rawAge: number) {
  const age = Math.max(20, Math.min(80, Number.isFinite(rawAge) ? rawAge : 35))
  const t = (age - 20) / 60 // 0.0 em 20 anos -> 1.0 em 80 anos

  let stageLabel = 'Porte Atlético'
  if (age >= 60) stageLabel = 'Lenda Veterana'
  else if (age >= 48) stageLabel = 'Porte Experiente'
  else if (age >= 33) stageLabel = 'Auge Profissional'

  // Transformação anatômica progressiva e realista
  const torsoWidth = 0.94 + t * 0.16 // mais esguio aos 20, mais robusto aos 60-80
  const bellyDepth = 0.92 + Math.pow(t, 1.35) * 0.34 // abdômen atlético aos 20, mais maduro aos 65+
  const shoulderScale = 1.02 - Math.max(0, t - 0.55) * 0.12 // ombros firmes até ~53, leve relaxamento na velhice
  const postureLean = Math.max(0, t - 0.45) * 0.085 // postura ereta jovem -> leve inclinação veterana
  const heightScale = 1.01 - Math.max(0, t - 0.6) * 0.045
  const grayBlend = age <= 45 ? 0 : Math.min(0.88, ((age - 45) / 30) * 0.88)

  return {
    age,
    stageLabel,
    torsoWidth,
    bellyDepth,
    shoulderScale,
    postureLean,
    heightScale,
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
    body: [config.top === 2 ? 'checkered' : config.gender === 'F' ? 'rounded' : 'squared'],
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
