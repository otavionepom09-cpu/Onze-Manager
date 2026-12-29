/**
 * Onze Manager 3D Studio Pro — Sistema Completo de Criação de Treinadores 3D.
 * Arquitetura: Modelos Humanos Fotorrealistas (Rocketbox GLB) + 208 ARKit Blend Shapes +
 * 6 Categorias (Corpo, Rosto, Cabelo, Pele & Olhos, Vestimentas, Calçados) + Foto Própria.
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

export interface BodyTypePreset {
  id: number
  label: string
  desc: string
  scaleX: number
  scaleZ: number
}

export interface FacialExpressionPreset {
  id: number
  label: string
  morphs: Record<string, number>
}

export interface Manager3DConfig {
  gender: ManagerGender
  // Corpo
  bodyType: number // 0..4 (Magro, Atlético, Médio, Robusto, Forte)
  heightCm: number // 160..200
  pose: number // 0..3 (Idle, Confident, Clap, Think)
  // Rosto (ARKit Blend Shapes)
  modelIdx: number // 0..5 (6 fisionomias masculinas / 6 femininas)
  expression: number // 0..4
  browHeight: number // -100..100
  eyeOpenness: number // -100..100
  cheekVolume: number // 0..100
  jawProjection: number // 0..100
  // Cabelo
  hairColor: number // 0..7
  grayOverride: number // -1 = automático pela idade, 0..100 = manual
  // Pele & Olhos
  skin: number // 0..5
  eyeTint: number // 0..4
  // Vestimentas & Calçados
  top: number // 0..2
  topColor: number // 0..5
  bottomColor: number // 0..4
  shoesColor: number // 0..4
  // Licença & DNA
  frame: LicenseFrame['id']
  archetype: number // 0..3
}

export const DEFAULT_MANAGER_3D_CONFIG: Manager3DConfig = {
  gender: 'M',
  bodyType: 1, // Atlético
  heightCm: 178,
  pose: 0,
  modelIdx: 0,
  expression: 1, // Confiante
  browHeight: 0,
  eyeOpenness: 0,
  cheekVolume: 0,
  jawProjection: 0,
  hairColor: 0,
  grayOverride: -1,
  skin: 0,
  eyeTint: 0,
  top: 0, // Traje Oficial de Gala
  topColor: 1,
  bottomColor: 0,
  shoesColor: 0,
  frame: 'emerald',
  archetype: 0,
}

export const BODY_TYPES: BodyTypePreset[] = [
  { id: 0, label: 'Magro', desc: 'Silhueta esguia e leve', scaleX: 0.92, scaleZ: 0.91 },
  { id: 1, label: 'Atlético', desc: 'Equilíbrio esportivo ideal', scaleX: 0.99, scaleZ: 0.98 },
  { id: 2, label: 'Médio', desc: 'Porte clássico natural', scaleX: 1.03, scaleZ: 1.03 },
  { id: 3, label: 'Forte', desc: 'Ombros e tronco mais largos', scaleX: 1.08, scaleZ: 1.05 },
  { id: 4, label: 'Robusto', desc: 'Porte encorpado de veterano', scaleX: 1.11, scaleZ: 1.12 },
]

export const FACIAL_EXPRESSIONS: FacialExpressionPreset[] = [
  {
    id: 0,
    label: 'Neutro',
    morphs: {},
  },
  {
    id: 1,
    label: 'Confiante',
    morphs: { mouthSmileLeft: 0.28, mouthSmileRight: 0.22, browOuterUpLeft: 0.18, eyeSquintLeft: 0.14, eyeSquintRight: 0.14 },
  },
  {
    id: 2,
    label: 'Sorridente',
    morphs: { mouthSmileLeft: 0.62, mouthSmileRight: 0.62, cheekSquintLeft: 0.35, cheekSquintRight: 0.35, browInnerUp: 0.15 },
  },
  {
    id: 3,
    label: 'Intenso / Sério',
    morphs: { browDownLeft: 0.45, browDownRight: 0.45, eyeSquintLeft: 0.25, eyeSquintRight: 0.25, mouthFrownLeft: 0.22, mouthFrownRight: 0.22 },
  },
  {
    id: 4,
    label: 'Analítico',
    morphs: { browDownLeft: 0.22, browOuterUpRight: 0.32, eyeSquintLeft: 0.18, mouthPressLeft: 0.25, mouthPressRight: 0.25 },
  },
]

export const SKIN_TONES = [
  { label: 'Natural', hex: 'ffffff' },
  { label: 'Claro', hex: 'ffe8d8' },
  { label: 'Bronzeado', hex: 'f2d1b8' },
  { label: 'Moreno', hex: 'd9b092' },
  { label: 'Pardo', hex: 'b88868' },
  { label: 'Retinto', hex: '8c6148' },
]

export const EYE_TINTS = [
  { label: 'Natural', hex: 'ffffff' },
  { label: 'Castanho Escuro', hex: '4a3525' },
  { label: 'Mel / Âmbar', hex: '9c6b30' },
  { label: 'Verde Esmeralda', hex: '2e7d5a' },
  { label: 'Azul Claro', hex: '3b82c4' },
]

export const HAIR_COLORS = [
  { label: 'Natural', hex: 'ffffff' },
  { label: 'Preto', hex: '3a3635' },
  { label: 'Castanho Escuro', hex: '5a3d2b' },
  { label: 'Castanho Claro', hex: '8c6344' },
  { label: 'Loiro', hex: 'd9b87a' },
  { label: 'Ruivo', hex: 'b85c38' },
  { label: 'Grisalho', hex: 'c5cbd4' },
  { label: 'Platinado', hex: 'e5e7eb' },
]

export const TOP_COLORS = [
  { label: 'Preto Ônix', hex: '232834' },
  { label: 'Azul Marinho', hex: '254673' },
  { label: 'Grafite', hex: '546070' },
  { label: 'Verde Onze', hex: '0e7c5b' },
  { label: 'Bordô', hex: '8a2438' },
  { label: 'Branco Neve', hex: 'f1f5f9' },
]

export const BOTTOM_COLORS = [
  { label: 'Preto', hex: '222630' },
  { label: 'Azul Marinho', hex: '233b5e' },
  { label: 'Grafite', hex: '475364' },
  { label: 'Cáqui / Bege', hex: 'b8a186' },
  { label: 'Cinza Claro', hex: '8892a0' },
]

export const SHOES_COLORS = [
  { label: 'Preto Social', hex: '20222a' },
  { label: 'Marrom Couro', hex: '6e4128' },
  { label: 'Branco Casual', hex: 'eef2f6' },
  { label: 'Esmeralda Sport', hex: '0a8a63' },
  { label: 'Grafite Escuro', hex: '4b5563' },
]

export interface ModelPreset {
  label: string
  tag: string
  glbPath: string
  personasHair: 'shortCombover' | 'fade' | 'curlyHighTop' | 'long' | 'bobCut' | 'straightBun' | 'curly'
}

export const MALE_MODELS: ModelPreset[] = [
  { label: 'Clássico', tag: 'Europeu', glbPath: '/models/pro/m_formal.glb', personasHair: 'shortCombover' },
  { label: 'Executivo', tag: 'Forte', glbPath: '/models/pro/m_exec.glb', personasHair: 'fade' },
  { label: 'Moderno', tag: 'Jovem', glbPath: '/models/pro/m_smart.glb', personasHair: 'shortCombover' },
  { label: 'Latino', tag: 'Sul-Americano', glbPath: '/models/pro/m_casual.glb', personasHair: 'curlyHighTop' },
  { label: 'Experiente', tag: 'Veterano', glbPath: '/models/pro/m_veteran.glb', personasHair: 'shortCombover' },
  { label: 'Oriental', tag: 'Asiático', glbPath: '/models/pro/m_asian.glb', personasHair: 'fade' },
]

export const FEMALE_MODELS: ModelPreset[] = [
  { label: 'Clássica', tag: 'Executiva', glbPath: '/models/pro/f_formal.glb', personasHair: 'long' },
  { label: 'Líder', tag: 'Forte', glbPath: '/models/pro/f_exec.glb', personasHair: 'straightBun' },
  { label: 'Moderna', tag: 'Estrategista', glbPath: '/models/pro/f_smart.glb', personasHair: 'bobCut' },
  { label: 'Esportiva', tag: 'Dinâmica', glbPath: '/models/pro/f_casual.glb', personasHair: 'curly' },
  { label: 'Europeia', tag: 'Elegante', glbPath: '/models/pro/f_classic.glb', personasHair: 'long' },
  { label: 'Internacional', tag: 'Visionária', glbPath: '/models/pro/f_south.glb', personasHair: 'straightBun' },
]

export const SIDELINE_POSES = [
  { label: 'Postura Padrão', anim: 'Idle' },
  { label: 'Confiante', anim: 'Confident' },
  { label: 'Aplaudindo', anim: 'Clap' },
  { label: 'Pensativo', anim: 'Think' },
]

export const TOP_STYLES_MALE = [
  { label: 'Traje Oficial de Gala', mode: 'original' as const },
  { label: 'Camisa Social', mode: 'shirt' as const },
  { label: 'Camiseta / Polo de Treino', mode: 'tee' as const },
]

export const TOP_STYLES_FEMALE = [
  { label: 'Traje Oficial de Gala', mode: 'original' as const },
  { label: 'Camisa Executiva', mode: 'shirt' as const },
  { label: 'Blusa Esportiva', mode: 'tee' as const },
]

export function getGenderOptions(gender: ManagerGender) {
  return gender === 'F'
    ? { models: FEMALE_MODELS, tops: TOP_STYLES_FEMALE }
    : { models: MALE_MODELS, tops: TOP_STYLES_MALE }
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
 * 6 faixas etárias oficiais (20 a 80 anos) com envelhecimento progressivo natural:
 * - Cabelo grisalho progressivo
 * - Sutis linhas de expressão (via ARKit brow/eye squint)
 * - Postura e maturidade sem jamais deformar a anatomia!
 */
export function getAgeVisualProfile(rawAge: number) {
  const age = Math.max(20, Math.min(80, Number.isFinite(rawAge) ? rawAge : 35))
  const t = (age - 20) / 60

  let stageLabel = 'Jovem'
  if (age >= 70) stageLabel = 'Idoso Avançado'
  else if (age >= 60) stageLabel = 'Idoso'
  else if (age >= 50) stageLabel = 'Maduro'
  else if (age >= 40) stageLabel = 'Meia-idade'
  else if (age >= 30) stageLabel = 'Adulto'

  const grayBlend = age < 45 ? 0 : Math.min(0.82, ((age - 45) / 32) * 0.82)
  const maturitySquint = age < 50 ? 0 : Math.min(0.18, ((age - 50) / 30) * 0.18)
  const ageScaleZ = 1 + Math.max(0, t - 0.35) * 0.06
  const ageScaleY = 1 - Math.max(0, t - 0.65) * 0.025

  return {
    age,
    stageLabel,
    grayBlend,
    maturitySquint,
    ageScaleZ,
    ageScaleY,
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
    toHexChar(c.modelIdx, gOpts.models.length - 1),
    toHexChar(c.hairColor, HAIR_COLORS.length - 1),
    toHexChar(c.pose, SIDELINE_POSES.length - 1),
    toHexChar(c.bodyType, BODY_TYPES.length - 1),
    toHexChar(c.top, gOpts.tops.length - 1),
    toHexChar(c.topColor, TOP_COLORS.length - 1),
    toHexChar(c.expression, FACIAL_EXPRESSIONS.length - 1),
    toHexChar(c.bottomColor, BOTTOM_COLORS.length - 1),
    toHexChar(c.eyeTint, EYE_TINTS.length - 1),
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
    ...DEFAULT_MANAGER_3D_CONFIG,
    gender,
    skin: fromHexChar(p[1], SKIN_TONES.length - 1, 0),
    modelIdx: fromHexChar(p[2], gOpts.models.length - 1, 0),
    hairColor: fromHexChar(p[3], HAIR_COLORS.length - 1, 0),
    pose: fromHexChar(p[4], SIDELINE_POSES.length - 1, 0),
    bodyType: fromHexChar(p[5], BODY_TYPES.length - 1, 1),
    top: fromHexChar(p[6], gOpts.tops.length - 1, 0),
    topColor: fromHexChar(p[7], TOP_COLORS.length - 1, 1),
    expression: fromHexChar(p[8], FACIAL_EXPRESSIONS.length - 1, 1),
    bottomColor: fromHexChar(p[9], BOTTOM_COLORS.length - 1, 0),
    eyeTint: fromHexChar(p[10], EYE_TINTS.length - 1, 0),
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
    bodyType: rand(BODY_TYPES.length),
    heightCm: 165 + rand(28),
    modelIdx: rand(gOpts.models.length),
    expression: rand(FACIAL_EXPRESSIONS.length),
    hairColor: rand(HAIR_COLORS.length),
    pose: rand(SIDELINE_POSES.length),
    top: rand(gOpts.tops.length),
    topColor: rand(TOP_COLORS.length),
    bottomColor: rand(BOTTOM_COLORS.length),
    shoesColor: rand(SHOES_COLORS.length),
    eyeTint: rand(EYE_TINTS.length),
  }
}

export function generate2DAvatarFrom3D(config: Manager3DConfig, age = 35): string {
  const gOpts = getGenderOptions(config.gender)
  const model = gOpts.models[config.modelIdx] || gOpts.models[0]
  const topColor = TOP_COLORS[config.topColor] || TOP_COLORS[0]
  const skinPalette = ['f3d4be', 'e6b896', 'cf956a', 'af6f45', '844c2c', '56311d']
  const skinHex = skinPalette[config.skin] || 'cf956a'
  const ageProf = getAgeVisualProfile(age)
  const gray = config.grayOverride >= 0 ? config.grayOverride / 100 : ageProf.grayBlend
  const hairHex = gray > 0 ? blendHexColor('2c221e', 'd1d5db', gray) : '2c221e'

  const bgGradient =
    config.frame === 'gold'
      ? ['1c1917', '451a03']
      : config.frame === 'crimson'
      ? ['180b12', '4c0519']
      : config.frame === 'obsidian'
      ? ['090d16', '1e293b']
      : ['071411', '064e3b']

  return createAvatar(personas, {
    seed: `onze-${config.gender}-${config.modelIdx}`,
    size: 256,
    backgroundColor: bgGradient,
    backgroundType: ['gradientLinear'],
    backgroundRotation: [160],
    skinColor: [skinHex],
    hair: [model.personasHair],
    hairColor: [hairHex],
    eyes: ['open'],
    mouth: [config.gender === 'F' ? 'smile' : 'smirk'],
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
