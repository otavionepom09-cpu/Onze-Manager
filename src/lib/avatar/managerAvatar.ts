/**
 * Onze Manager 3D Studio — Sistema Paramétrico de 2 Modelos-Base (Masculino e Feminino).
 * 92 Morph Targets reais (Corpo + 13 sliders faciais + Idade + 32 Corretivos),
 * Materiais PBR independentes (Skin, Iris, Eyebrow, Hair, Cloth),
 * Cabelos e Vestimentas 3D modulares CC0.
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
  // 1. Identidade (somente 2 modelos-base: Masculino Padrão ou Feminino Padrão)
  gender: ManagerGender

  // 2. Corpo (sliders bipolares -100..100 com clamps anatômicos seguros)
  height: number // -100..100 -> height_short / height_tall
  weight: number // -100..100 -> weight_min / weight_max
  muscle: number // -100..100 -> muscle_min / muscle_max
  proportions: number // -100..100 -> proportions_ideal / proportions_uncommon

  // 3. Rosto (Testa & Orelhas)
  forehead: number // -100..100 -> face_forehead_decr / incr
  earSize: number // -100..100 -> face_ear_size_decr / incr

  // 4. Olhos e Sobrancelhas
  eyeSize: number // -100..100 -> face_eye_size_decr / incr
  eyeSpacing: number // -100..100 -> face_eye_spacing_decr / incr
  eyeTilt: number // -100..100 -> face_eye_tilt_decr / incr
  eyeColor: number // 0..5 (material Iris independente)
  eyebrowColor: number // 0..7 (material Eyebrow/Eyelash independente)

  // 5. Nariz e Boca
  noseWidth: number // -100..100 -> face_nose_width_decr / incr
  noseLength: number // -100..100 -> face_nose_length_decr / incr
  noseHeight: number // -100..100 -> face_nose_height_decr / incr
  mouthWidth: number // -100..100 -> face_mouth_width_decr / incr
  lipThickness: number // -100..100 -> face_lips_decr / incr

  // 6. Mandíbula e Bochechas
  jawWidth: number // -100..100 -> face_jaw_width_decr / incr
  chinSize: number // -100..100 -> face_chin_decr / incr
  cheekbones: number // -100..100 -> face_cheekbones_decr / incr

  // 7. Cabelo (modelo 3D independente + cor independente + grisalho)
  hairStyle: number // 0..8 (8 modelos GLB + Careca)
  hairColor: number // 0..7
  grayOverride: number // -1 = automático pela idade, 0..100 = manual

  // 8. Pele e Detalhes
  skin: number // 0..5
  frame: LicenseFrame['id']
  archetype: number // 0..3

  // 9. Vestimentas (Parte Superior + Parte Inferior independentes)
  top: number // 0..4
  topColor: number // 0..5
  bottom: number // 0..2
  bottomColor: number // 0..4

  // 10. Calçados
  shoes: number // 0..1
  shoesColor: number // 0..4
}

export const DEFAULT_MANAGER_3D_CONFIG: Manager3DConfig = {
  gender: 'M',
  height: 0,
  weight: 0,
  muscle: 20,
  proportions: 0,
  forehead: 0,
  earSize: 0,
  eyeSize: 0,
  eyeSpacing: 0,
  eyeTilt: 0,
  eyeColor: 0,
  eyebrowColor: 0,
  noseWidth: 0,
  noseLength: 0,
  noseHeight: 0,
  mouthWidth: 0,
  lipThickness: 0,
  jawWidth: 0,
  chinSize: 0,
  cheekbones: 0,
  hairStyle: 0,
  hairColor: 0,
  grayOverride: -1,
  skin: 2,
  frame: 'emerald',
  archetype: 0,
  top: 0,
  topColor: 1,
  bottom: 0,
  bottomColor: 0,
  shoes: 0,
  shoesColor: 0,
}

export const SKIN_TONES = [
  { label: 'Claro', hex: 'f3d4be' },
  { label: 'Pêssego', hex: 'e6b896' },
  { label: 'Moreno Claro', hex: 'cf956a' },
  { label: 'Moreno', hex: 'af6f45' },
  { label: 'Pardo Escuro', hex: '844c2c' },
  { label: 'Retinto', hex: '56311d' },
]

export const EYE_COLORS = [
  { label: 'Castanho Escuro', hex: '3b2416' },
  { label: 'Castanho Claro', hex: '6b4423' },
  { label: 'Mel / Âmbar', hex: '9e6b2b' },
  { label: 'Verde', hex: '2e6f4e' },
  { label: 'Azul', hex: '2f6ea8' },
  { label: 'Cinza Claro', hex: '708090' },
]

export const HAIR_COLORS = [
  { label: 'Preto', hex: '1b1817' },
  { label: 'Castanho Escuro', hex: '3d2517' },
  { label: 'Castanho', hex: '633c22' },
  { label: 'Castanho Claro', hex: '8c5a32' },
  { label: 'Loiro', hex: 'c7984b' },
  { label: 'Ruivo', hex: '9a3412' },
  { label: 'Grisalho', hex: '8e95a0' },
  { label: 'Branco', hex: 'e2e5ea' },
]

export const TOP_COLORS = [
  { label: 'Preto Ônix', hex: '1d222c' },
  { label: 'Azul Marinho', hex: '1f3b63' },
  { label: 'Grafite', hex: '434e5e' },
  { label: 'Verde Onze', hex: '0b6e4f' },
  { label: 'Bordô', hex: '781e30' },
  { label: 'Branco Neve', hex: 'e8ecf2' },
]

export const BOTTOM_COLORS = [
  { label: 'Preto', hex: '191d26' },
  { label: 'Azul Marinho', hex: '1c304f' },
  { label: 'Grafite', hex: '3a4454' },
  { label: 'Cáqui / Bege', hex: 'a69076' },
  { label: 'Jeans Azul', hex: '33537d' },
]

export const SHOES_COLORS = [
  { label: 'Preto Social', hex: '1b1d24' },
  { label: 'Marrom Couro', hex: '5e3520' },
  { label: 'Branco Casual', hex: 'e8ecf2' },
  { label: 'Esmeralda Sport', hex: '0a7a57' },
  { label: 'Grafite', hex: '4b5563' },
]

export interface HairOption {
  label: string
  glbPath: string | null
  personasHair:
    | 'shortCombover'
    | 'fade'
    | 'bald'
    | 'curlyHighTop'
    | 'curly'
    | 'long'
    | 'bobCut'
    | 'bobBangs'
    | 'straightBun'
    | 'extraLong'
}

export const HAIR_STYLES: HairOption[] = [
  { label: 'Social Curto', glbPath: '/models/hair_short02.glb', personasHair: 'shortCombover' },
  { label: 'Curto Alinhado', glbPath: '/models/hair_short04.glb', personasHair: 'fade' },
  { label: 'Careca / Calvície', glbPath: null, personasHair: 'bald' },
  { label: 'Médio / Chanel', glbPath: '/models/hair_bob02.glb', personasHair: 'bobCut' },
  { label: 'Chanel Longo', glbPath: '/models/hair_bob01.glb', personasHair: 'extraLong' },
  { label: 'Longo Liso', glbPath: '/models/hair_long01.glb', personasHair: 'long' },
  { label: 'Rabo de Cavalo', glbPath: '/models/hair_ponytail01.glb', personasHair: 'straightBun' },
  { label: 'Trança', glbPath: '/models/hair_braid01.glb', personasHair: 'straightBun' },
  { label: 'Afro / Crespo', glbPath: '/models/hair_afro01.glb', personasHair: 'curlyHighTop' },
]

export interface ClothingOption {
  label: string
  glbPath: string
  underLayerGlb?: string
}

export const TOP_OPTIONS: ClothingOption[] = [
  { label: 'Blazer / Jaqueta', glbPath: '/models/clothing_jacket.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Camisa Social', glbPath: '/models/clothing_shirt.glb' },
  { label: 'Sobretudo Técnico', glbPath: '/models/clothing_trenchcoat.glb', underLayerGlb: '/models/clothing_shirt.glb' },
  { label: 'Agasalho Esportivo', glbPath: '/models/clothing_hoodie.glb' },
  { label: 'Camiseta / Polo', glbPath: '/models/clothing_tshirt.glb' },
]

export const BOTTOM_OPTIONS_MALE: ClothingOption[] = [
  { label: 'Calça Social / Jeans', glbPath: '/models/clothing_jeans.glb' },
  { label: 'Bermuda Esportiva', glbPath: '/models/clothing_shorts.glb' },
]

export const BOTTOM_OPTIONS_FEMALE: ClothingOption[] = [
  { label: 'Calça Alfaiataria / Jeans', glbPath: '/models/clothing_jeans.glb' },
  { label: 'Saia Executiva', glbPath: '/models/clothing_skirt.glb' },
  { label: 'Bermuda Esportiva', glbPath: '/models/clothing_shorts.glb' },
]

export const SHOE_OPTIONS: ClothingOption[] = [
  { label: 'Sapato Social / Tênis', glbPath: '/models/clothing_shoes.glb' },
  { label: 'Bota', glbPath: '/models/clothing_boots.glb' },
]

export function getBottomOptions(gender: ManagerGender): ClothingOption[] {
  return gender === 'F' ? BOTTOM_OPTIONS_FEMALE : BOTTOM_OPTIONS_MALE
}

export const BODY_QUICK_PRESETS: { label: string; weight: number; muscle: number }[] = [
  { label: 'Magro', weight: -70, muscle: -20 },
  { label: 'Atlético', weight: -15, muscle: 55 },
  { label: 'Médio', weight: 0, muscle: 10 },
  { label: 'Forte', weight: 25, muscle: 75 },
  { label: 'Robusto', weight: 75, muscle: 15 },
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
  {
    id: 4,
    label: 'Equilibrado',
    shortLabel: 'Equilibrado',
    desc: 'Gestão completa e balanceada com o mesmo nível em tática, vestiário, base e mercado.',
    stats: { tat: 82, ges: 82, bas: 82, neg: 82 },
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

export function getAgeVisualProfile(rawAge: number) {
  const age = Math.max(20, Math.min(80, Number.isFinite(rawAge) ? rawAge : 35))

  let stageLabel = 'Jovem'
  if (age >= 70) stageLabel = 'Idoso Avançado'
  else if (age >= 60) stageLabel = 'Idoso'
  else if (age >= 50) stageLabel = 'Maduro'
  else if (age >= 40) stageLabel = 'Meia-idade'
  else if (age >= 30) stageLabel = 'Adulto'

  const ageOldMorph = Math.max(0, Math.min(0.85, (age - 28) / 56))
  const grayBlend = age < 45 ? 0 : Math.min(0.85, ((age - 45) / 32) * 0.85)

  return { age, stageLabel, ageOldMorph, grayBlend }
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
  const bottoms = getBottomOptions(c.gender)
  const payload = [
    c.gender === 'F' ? 'F' : 'M',
    toHexChar(c.skin, SKIN_TONES.length - 1),
    toHexChar(c.hairStyle, HAIR_STYLES.length - 1),
    toHexChar(c.hairColor, HAIR_COLORS.length - 1),
    toHexChar(c.eyeColor, EYE_COLORS.length - 1),
    toHexChar(c.eyebrowColor, HAIR_COLORS.length - 1),
    toHexChar(c.top, TOP_OPTIONS.length - 1),
    toHexChar(c.topColor, TOP_COLORS.length - 1),
    toHexChar(c.bottom, bottoms.length - 1),
    toHexChar(c.bottomColor, BOTTOM_COLORS.length - 1),
    toHexChar(c.shoes, SHOE_OPTIONS.length - 1),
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
  const bottoms = getBottomOptions(gender)
  const frameObj = LICENSE_FRAMES.find((f) => f.code === parts[2]) || LICENSE_FRAMES[0]
  return {
    ...DEFAULT_MANAGER_3D_CONFIG,
    gender,
    skin: fromHexChar(p[1], SKIN_TONES.length - 1, 2),
    hairStyle: fromHexChar(p[2], HAIR_STYLES.length - 1, 0),
    hairColor: fromHexChar(p[3], HAIR_COLORS.length - 1, 0),
    eyeColor: fromHexChar(p[4], EYE_COLORS.length - 1, 0),
    eyebrowColor: fromHexChar(p[5], HAIR_COLORS.length - 1, 0),
    top: fromHexChar(p[6], TOP_OPTIONS.length - 1, 0),
    topColor: fromHexChar(p[7], TOP_COLORS.length - 1, 1),
    bottom: fromHexChar(p[8], bottoms.length - 1, 0),
    bottomColor: fromHexChar(p[9], BOTTOM_COLORS.length - 1, 0),
    shoes: fromHexChar(p[10], SHOE_OPTIONS.length - 1, 0),
    shoesColor: fromHexChar(p[11], SHOES_COLORS.length - 1, 0),
    frame: frameObj.id,
    archetype: fromHexChar(parts[3], MANAGER_ARCHETYPES.length - 1, 0),
  }
}

export function generate2DAvatarFrom3D(config: Manager3DConfig, age = 35): string {
  const skin = SKIN_TONES[config.skin] || SKIN_TONES[2]
  const hair = HAIR_STYLES[config.hairStyle] || HAIR_STYLES[0]
  const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
  const ageProf = getAgeVisualProfile(age)
  const gray = config.grayOverride >= 0 ? config.grayOverride / 100 : ageProf.grayBlend
  const effectiveHairHex = gray > 0 ? blendHexColor(rawHairHex, 'dce0e6', gray) : rawHairHex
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
    eyes: ['open'],
    mouth: [config.gender === 'F' ? 'smile' : 'smirk'],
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
