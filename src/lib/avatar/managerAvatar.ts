/**
 * Onze Avatar Studio — Motor de configuração do personagem do Treinador.
 * Codifica todas as características em ~26 caracteres para salvar diretamente
 * em `managers.avatar_key` (100% compatível com o banco atual, sem migration!).
 */

export interface ManagerAvatarConfig {
  gender: 'M' | 'F'
  skin: number // 0..5
  hairStyle: number // 0..7
  hairColor: number // 0..6
  eyeColor: number // 0..4
  expression: number // 0..3
  beard: number // 0..4
  glasses: number // 0..3
  outfit: number // 0..3
}

export const SKIN_TONES = [
  { label: 'Claro', base: '#FBD9C4', shadow: '#E3B498' },
  { label: 'Bege', base: '#F1C29B', shadow: '#D39B72' },
  { label: 'Dourado', base: '#D9A074', shadow: '#B87C50' },
  { label: 'Moreno', base: '#B87A52', shadow: '#945B37' },
  { label: 'Castanho', base: '#8C5638', shadow: '#6B3D24' },
  { label: 'Escuro', base: '#5C3824', shadow: '#3F2415' },
] as const

export const HAIR_STYLES = [
  'Raspado / Careca',
  'Curto Executivo',
  'Social Clássico',
  'Ondulado Moderno',
  'Black Power',
  'Coque / Amarrado',
  'Longo Liso',
  'Longo Ondulado',
] as const

export const HAIR_COLORS = [
  { label: 'Preto', hex: '#1A1A20', highlight: '#333340' },
  { label: 'Castanho Esc.', hex: '#3B2618', highlight: '#5A3B27' },
  { label: 'Castanho Cl.', hex: '#6E472B', highlight: '#8C5E3C' },
  { label: 'Loiro', hex: '#D4A84F', highlight: '#E8C574' },
  { label: 'Ruivo', hex: '#A84226', highlight: '#C95A3A' },
  { label: 'Grisalho', hex: '#8A93A2', highlight: '#B5BDC9' },
  { label: 'Platinado', hex: '#E5E7EB', highlight: '#FFFFFF' },
] as const

export const EYE_COLORS = [
  { label: 'Castanho', hex: '#3B2314' },
  { label: 'Azul', hex: '#2563EB' },
  { label: 'Verde', hex: '#059669' },
  { label: 'Mel', hex: '#B45309' },
  { label: 'Cinza', hex: '#475569' },
] as const

export const EXPRESSIONS = [
  'Confiante',
  'Sério / Tático',
  'Sorriso Largo',
  'Intenso',
] as const

export const BEARDS = [
  'Sem barba',
  'Por fazer',
  'Barba curta',
  'Barba cheia',
  'Cavanhaque',
] as const

export const GLASSES = [
  'Nenhum',
  'Óculos Executivo',
  'Óculos Escuros',
  'Fone Tático',
] as const

export const OUTFITS = [
  { label: 'Terno Executivo', primary: '#1E293B', accent: '#10B981', shirt: '#F8FAFC' },
  { label: 'Agasalho Onze', primary: '#065F46', accent: '#34D399', shirt: '#0F172A' },
  { label: 'Polo Tática', primary: '#0F172A', accent: '#F59E0B', shirt: '#1E293B' },
  { label: 'Suéter Clássico', primary: '#312E81', accent: '#E2E8F0', shirt: '#FFFFFF' },
] as const

export const DEFAULT_AVATAR_CONFIG: ManagerAvatarConfig = {
  gender: 'M',
  skin: 1,
  hairStyle: 1,
  hairColor: 0,
  eyeColor: 0,
  expression: 0,
  beard: 1,
  glasses: 0,
  outfit: 0,
}

/**
 * Codifica em string compacta de 11 caracteres: ex "av:M11000100"
 */
export function encodeAvatarConfig(c: ManagerAvatarConfig): string {
  return `av:${c.gender}${c.skin}${c.hairStyle}${c.hairColor}${c.eyeColor}${c.expression}${c.beard}${c.glasses}${c.outfit}`
}

/**
 * Decodifica qualquer avatar_key (inclusive legados 'tactical-1'..'tactical-5')
 */
export function decodeAvatarConfig(key?: string | null): ManagerAvatarConfig {
  if (key && key.startsWith('av:') && key.length >= 12) {
    const body = key.slice(3)
    const gender = body[0] === 'F' ? 'F' : 'M'
    const num = (idx: number, max: number, fallback: number) => {
      const n = parseInt(body[idx], 10)
      return Number.isFinite(n) && n >= 0 && n <= max ? n : fallback
    }
    return {
      gender,
      skin: num(1, SKIN_TONES.length - 1, 1),
      hairStyle: num(2, HAIR_STYLES.length - 1, 1),
      hairColor: num(3, HAIR_COLORS.length - 1, 0),
      eyeColor: num(4, EYE_COLORS.length - 1, 0),
      expression: num(5, EXPRESSIONS.length - 1, 0),
      beard: num(6, BEARDS.length - 1, 0),
      glasses: num(7, GLASSES.length - 1, 0),
      outfit: num(8, OUTFITS.length - 1, 0),
    }
  }
  return { ...DEFAULT_AVATAR_CONFIG }
}

export function randomizeAvatarConfig(): ManagerAvatarConfig {
  const gender: 'M' | 'F' = Math.random() < 0.5 ? 'M' : 'F'
  return {
    gender,
    skin: Math.floor(Math.random() * SKIN_TONES.length),
    hairStyle:
      gender === 'F'
        ? [5, 6, 7, 3][Math.floor(Math.random() * 4)]
        : Math.floor(Math.random() * 6),
    hairColor: Math.floor(Math.random() * HAIR_COLORS.length),
    eyeColor: Math.floor(Math.random() * EYE_COLORS.length),
    expression: Math.floor(Math.random() * EXPRESSIONS.length),
    beard: gender === 'F' ? 0 : Math.floor(Math.random() * BEARDS.length),
    glasses: Math.random() < 0.45 ? Math.floor(Math.random() * GLASSES.length) : 0,
    outfit: Math.floor(Math.random() * OUTFITS.length),
  }
}
