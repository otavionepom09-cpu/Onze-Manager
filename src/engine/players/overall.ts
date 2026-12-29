import type { PlayerAttributesFM } from '@/lib/constants/football'

type WeightMap = Partial<Record<keyof PlayerAttributesFM, number>>

/**
 * Pesos por posição para cálculo determinístico do Overall (1–99)
 * a partir dos 42 atributos (escala 1–20).
 */
const POSITION_WEIGHTS: Record<string, WeightMap> = {
  GK: {
    gk_reflexes: 0.18,
    gk_positioning: 0.17,
    gk_handling: 0.14,
    gk_one_on_ones: 0.11,
    gk_aerial_reach: 0.09,
    gk_distribution: 0.08,
    gk_rushing_out: 0.06,
    gk_penalties: 0.04,
    concentration: 0.05,
    decisions: 0.04,
    agility: 0.04,
  },
  CB: {
    marking: 0.16,
    tackling: 0.16,
    positioning: 0.14,
    heading: 0.11,
    strength: 0.1,
    anticipation: 0.09,
    concentration: 0.08,
    decisions: 0.06,
    jumping: 0.05,
    pace: 0.05,
  },
  LB: {
    pace: 0.13,
    stamina: 0.12,
    tackling: 0.12,
    marking: 0.11,
    crossing: 0.12,
    positioning: 0.1,
    acceleration: 0.08,
    short_passing: 0.07,
    decisions: 0.08,
    teamwork: 0.07,
  },
  RB: {
    pace: 0.13,
    stamina: 0.12,
    tackling: 0.12,
    marking: 0.11,
    crossing: 0.12,
    positioning: 0.1,
    acceleration: 0.08,
    short_passing: 0.07,
    decisions: 0.08,
    teamwork: 0.07,
  },
  DM: {
    tackling: 0.14,
    positioning: 0.14,
    marking: 0.11,
    short_passing: 0.12,
    decisions: 0.11,
    stamina: 0.1,
    anticipation: 0.09,
    strength: 0.07,
    concentration: 0.06,
    teamwork: 0.06,
  },
  CM: {
    short_passing: 0.14,
    long_passing: 0.1,
    vision: 0.12,
    decisions: 0.11,
    stamina: 0.1,
    first_touch: 0.09,
    ball_control: 0.09,
    technique: 0.08,
    teamwork: 0.09,
    positioning: 0.08,
  },
  AM: {
    vision: 0.15,
    creativity: 0.13,
    short_passing: 0.12,
    technique: 0.11,
    dribbling: 0.11,
    first_touch: 0.1,
    ball_control: 0.09,
    finishing: 0.07,
    decisions: 0.07,
    composure: 0.05,
  },
  LW: {
    pace: 0.14,
    acceleration: 0.13,
    dribbling: 0.14,
    crossing: 0.11,
    finishing: 0.1,
    technique: 0.1,
    agility: 0.09,
    ball_control: 0.08,
    first_touch: 0.06,
    decisions: 0.05,
  },
  RW: {
    pace: 0.14,
    acceleration: 0.13,
    dribbling: 0.14,
    crossing: 0.11,
    finishing: 0.1,
    technique: 0.1,
    agility: 0.09,
    ball_control: 0.08,
    first_touch: 0.06,
    decisions: 0.05,
  },
  CF: {
    finishing: 0.15,
    dribbling: 0.12,
    first_touch: 0.11,
    ball_control: 0.1,
    vision: 0.1,
    composure: 0.1,
    acceleration: 0.09,
    decisions: 0.09,
    anticipation: 0.08,
    short_passing: 0.06,
  },
  ST: {
    finishing: 0.2,
    composure: 0.13,
    anticipation: 0.12,
    first_touch: 0.1,
    heading: 0.09,
    acceleration: 0.09,
    pace: 0.08,
    strength: 0.07,
    decisions: 0.06,
    ball_control: 0.06,
  },
}

function readAttr(attrs: PlayerAttributesFM, key: keyof PlayerAttributesFM): number {
  const direct = attrs[key]
  if (typeof direct === 'number') return direct
  // Fallbacks seguros para registros legados
  if (key === 'short_passing' || key === 'long_passing') return attrs.passing ?? 10
  if (key === 'ball_control') return attrs.first_touch ?? 10
  if (key === 'creativity') return attrs.vision ?? 10
  if (key === 'consistency') return attrs.concentration ?? 10
  if (key === 'natural_fitness') return attrs.stamina ?? 10
  if (key.startsWith('gk_')) return attrs.goalkeeping ?? 3
  return 10
}

/**
 * Calcula o Overall (1–99) de forma determinística a partir dos 42 atributos (1–20)
 * ponderados pela posição principal do atleta.
 */
export function calculatePositionOverall(
  position: string,
  attrs: PlayerAttributesFM
): number {
  const weights = POSITION_WEIGHTS[position] || POSITION_WEIGHTS.CM
  let weightedSum = 0
  let totalWeight = 0

  for (const [key, weight] of Object.entries(weights)) {
    if (!weight || weight <= 0) continue
    const val = readAttr(attrs, key as keyof PlayerAttributesFM)
    weightedSum += val * weight
    totalWeight += weight
  }

  if (totalWeight <= 0) return 60
  const avg20 = weightedSum / totalWeight // 1..20
  // Mapeia escala 1..20 -> 20..98 de forma linear e realista
  // avg20 = 10 -> ~58, avg20 = 13 -> ~70, avg20 = 15 -> ~78, avg20 = 17 -> ~86, avg20 = 19 -> ~94
  return Math.max(25, Math.min(98, Math.round(18 + avg20 * 4.0)))
}
