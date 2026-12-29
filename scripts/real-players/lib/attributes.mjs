/**
 * Motor determinístico de geração de 42 atributos (escala 1–20),
 * cálculo de Overall ponderado por posição, Potencial e Valor de Mercado.
 *
 * ZERO uso de Math.random(): toda variação é determinística a partir do
 * external_id do atleta, garantindo reprodutibilidade e coerência esportiva.
 */

export const VALID_POSITIONS = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'CF', 'ST']

export const POSITION_WEIGHTS = {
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

/**
 * Hash FNV-1a 32-bit determinístico para gerar microvariação estável por (externalId, key).
 */
function fnv1a(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Retorna inteiro determinístico em [-1, 0, +1] ou [-2..+2] */
function deterministicOffset(seed, key, range = 1) {
  const h = fnv1a(`${seed}:${key}`)
  const span = range * 2 + 1
  return (h % span) - range
}

function clamp20(v) {
  return Math.max(1, Math.min(20, Math.round(v)))
}

/**
 * Perfis de offset por posição em relação à base competitiva do atleta (1–20).
 */
const POSITION_PROFILES = {
  GK: {
    finishing: -8, short_passing: -2, long_passing: -1, crossing: -7, dribbling: -7,
    first_touch: -3, ball_control: -3, heading: -5, marking: -7, tackling: -6,
    technique: -4, free_kicks: -7, penalties: -7, corners: -8,
    decisions: 0, vision: -2, positioning: 1, concentration: 1, composure: 0,
    teamwork: 0, determination: 0, leadership: 0, anticipation: 1, creativity: -5,
    aggression: -3, consistency: 1,
    pace: -4, acceleration: -4, strength: 0, stamina: -3, agility: 1,
    balance: 0, jumping: 1, natural_fitness: 0,
    gk_reflexes: 1.5, gk_positioning: 1.5, gk_rushing_out: 0.5, gk_one_on_ones: 1,
    gk_penalties: 0.5, gk_aerial_reach: 1, gk_distribution: 0.5, gk_handling: 1.5,
  },
  CB: {
    finishing: -5, short_passing: -1, long_passing: -1, crossing: -4, dribbling: -4,
    first_touch: -2, ball_control: -2, heading: 2, marking: 2, tackling: 2,
    technique: -2, free_kicks: -5, penalties: -3, corners: -6,
    decisions: 0, vision: -2, positioning: 2, concentration: 1.5, composure: 0,
    teamwork: 0.5, determination: 1, leadership: 1, anticipation: 1.5, creativity: -4,
    aggression: 1.5, consistency: 1,
    pace: -1, acceleration: -1.5, strength: 2, stamina: 0, agility: -1.5,
    balance: 0, jumping: 2, natural_fitness: 0.5,
  },
  LB: {
    finishing: -3, short_passing: 0, long_passing: -1, crossing: 1.5, dribbling: 0,
    first_touch: 0, ball_control: 0, heading: -1, marking: 1, tackling: 1.5,
    technique: 0, free_kicks: -2, penalties: -3, corners: 0,
    decisions: 0, vision: -1, positioning: 0.5, concentration: 0, composure: -0.5,
    teamwork: 1, determination: 0.5, leadership: -1, anticipation: 0.5, creativity: -1,
    aggression: 0.5, consistency: 0,
    pace: 2, acceleration: 2, strength: -1, stamina: 2, agility: 1,
    balance: 0.5, jumping: -1, natural_fitness: 1,
  },
  RB: {
    finishing: -3, short_passing: 0, long_passing: -1, crossing: 1.5, dribbling: 0,
    first_touch: 0, ball_control: 0, heading: -1, marking: 1, tackling: 1.5,
    technique: 0, free_kicks: -2, penalties: -3, corners: 0,
    decisions: 0, vision: -1, positioning: 0.5, concentration: 0, composure: -0.5,
    teamwork: 1, determination: 0.5, leadership: -1, anticipation: 0.5, creativity: -1,
    aggression: 0.5, consistency: 0,
    pace: 2, acceleration: 2, strength: -1, stamina: 2, agility: 1,
    balance: 0.5, jumping: -1, natural_fitness: 1,
  },
  DM: {
    finishing: -3, short_passing: 1, long_passing: 1, crossing: -2, dribbling: -1,
    first_touch: 0.5, ball_control: 0.5, heading: 0, marking: 1.5, tackling: 2,
    technique: 0, free_kicks: -2, penalties: -2, corners: -3,
    decisions: 1, vision: 0.5, positioning: 2, concentration: 1, composure: 0.5,
    teamwork: 1.5, determination: 1, leadership: 0.5, anticipation: 1.5, creativity: -1,
    aggression: 1.5, consistency: 1,
    pace: -1, acceleration: -1, strength: 1.5, stamina: 2, agility: -0.5,
    balance: 0.5, jumping: 0, natural_fitness: 1,
  },
  CM: {
    finishing: -1, short_passing: 2, long_passing: 1.5, crossing: 0, dribbling: 0.5,
    first_touch: 1.5, ball_control: 1.5, heading: -1, marking: 0, tackling: 0.5,
    technique: 1.5, free_kicks: 0, penalties: 0, corners: 0.5,
    decisions: 1.5, vision: 1.5, positioning: 1, concentration: 0.5, composure: 1,
    teamwork: 1.5, determination: 0.5, leadership: 0, anticipation: 1, creativity: 1,
    aggression: 0, consistency: 1,
    pace: 0, acceleration: 0, strength: 0, stamina: 2, agility: 0.5,
    balance: 0.5, jumping: -1, natural_fitness: 1,
  },
  AM: {
    finishing: 1, short_passing: 2, long_passing: 1, crossing: 1, dribbling: 2,
    first_touch: 2, ball_control: 2, heading: -2, marking: -3, tackling: -3,
    technique: 2, free_kicks: 1.5, penalties: 1, corners: 1.5,
    decisions: 1, vision: 2.5, positioning: 0.5, concentration: 0, composure: 1.5,
    teamwork: 0.5, determination: 0, leadership: -0.5, anticipation: 1, creativity: 2.5,
    aggression: -2, consistency: 0,
    pace: 0.5, acceleration: 1, strength: -1.5, stamina: 0.5, agility: 1.5,
    balance: 1, jumping: -2, natural_fitness: 0,
  },
  LW: {
    finishing: 1, short_passing: 0.5, long_passing: -1, crossing: 1.5, dribbling: 2.5,
    first_touch: 1.5, ball_control: 1.5, heading: -2, marking: -4, tackling: -4,
    technique: 1.5, free_kicks: 0, penalties: 0, corners: 1,
    decisions: 0, vision: 0.5, positioning: 0, concentration: -0.5, composure: 0.5,
    teamwork: 0, determination: 0.5, leadership: -1.5, anticipation: 1, creativity: 1.5,
    aggression: -1.5, consistency: 0,
    pace: 2.5, acceleration: 2.5, strength: -2, stamina: 1, agility: 2,
    balance: 1, jumping: -1.5, natural_fitness: 0.5,
  },
  RW: {
    finishing: 1, short_passing: 0.5, long_passing: -1, crossing: 1.5, dribbling: 2.5,
    first_touch: 1.5, ball_control: 1.5, heading: -2, marking: -4, tackling: -4,
    technique: 1.5, free_kicks: 0, penalties: 0, corners: 1,
    decisions: 0, vision: 0.5, positioning: 0, concentration: -0.5, composure: 0.5,
    teamwork: 0, determination: 0.5, leadership: -1.5, anticipation: 1, creativity: 1.5,
    aggression: -1.5, consistency: 0,
    pace: 2.5, acceleration: 2.5, strength: -2, stamina: 1, agility: 2,
    balance: 1, jumping: -1.5, natural_fitness: 0.5,
  },
  CF: {
    finishing: 2, short_passing: 1, long_passing: -1, crossing: 0, dribbling: 2,
    first_touch: 2, ball_control: 2, heading: 0, marking: -4, tackling: -4,
    technique: 1.5, free_kicks: 0.5, penalties: 1, corners: -1,
    decisions: 1, vision: 1.5, positioning: 1, concentration: 0, composure: 1.5,
    teamwork: 0.5, determination: 0.5, leadership: -1, anticipation: 1.5, creativity: 1.5,
    aggression: -1, consistency: 0.5,
    pace: 1, acceleration: 1.5, strength: -0.5, stamina: 0.5, agility: 1.5,
    balance: 1, jumping: 0, natural_fitness: 0.5,
  },
  ST: {
    finishing: 2.5, short_passing: -0.5, long_passing: -2, crossing: -2, dribbling: 0.5,
    first_touch: 1.5, ball_control: 1, heading: 1.5, marking: -5, tackling: -5,
    technique: 1, free_kicks: -1, penalties: 1.5, corners: -4,
    decisions: 0.5, vision: -0.5, positioning: 1.5, concentration: 0, composure: 2,
    teamwork: 0, determination: 1, leadership: -0.5, anticipation: 2, creativity: 0,
    aggression: 0, consistency: 0.5,
    pace: 1, acceleration: 1.5, strength: 1.5, stamina: 0, agility: 0.5,
    balance: 0.5, jumping: 1.5, natural_fitness: 0.5,
  },
}

export function calculatePositionOverall(position, attrs) {
  const weights = POSITION_WEIGHTS[position] || POSITION_WEIGHTS.CM
  let weightedSum = 0
  let totalWeight = 0
  for (const [key, weight] of Object.entries(weights)) {
    if (!weight || weight <= 0) continue
    const val = typeof attrs[key] === 'number' ? attrs[key] : 10
    weightedSum += val * weight
    totalWeight += weight
  }
  if (totalWeight <= 0) return 60
  const avg20 = weightedSum / totalWeight
  return Math.max(25, Math.min(98, Math.round(18 + avg20 * 4.0)))
}

/**
 * Gera os 42 atributos individuais (1–20) de forma determinística e realista
 * conforme reputação do clube, tier da divisão, posição, idade e experiência.
 */
export function generateRealisticAttributes({
  externalId,
  position,
  clubReputation = 65,
  divisionTier = 1,
  age = 24,
  isCaptain = false,
  hasWikidata = true,
}) {
  const pos = VALID_POSITIONS.includes(position) ? position : 'CM'
  const profile = POSITION_PROFILES[pos] || POSITION_PROFILES.CM

  // Base 1–20 derivada da reputação do clube (ex: rep 85 -> ~13.8, rep 70 -> ~11.8, rep 55 -> ~9.8, rep 40 -> ~8.0)
  // Garante distribuição realista sem inflar notas 18–20 em divisões inferiores.
  const repBase = 5.5 + (Math.max(30, Math.min(95, clubReputation)) - 30) * 0.135
  const tierAdjust =
    divisionTier === 1 ? 0.4 : divisionTier === 2 ? -0.2 : divisionTier === 3 ? -0.7 : -1.2

  // Ajuste por idade (auge físico 23–28, maturação mental 27+)
  const safeAge = typeof age === 'number' && age >= 15 && age <= 45 ? age : 24
  const ageOverallMod =
    safeAge <= 19 ? -1.1 : safeAge <= 21 ? -0.5 : safeAge <= 29 ? 0.3 : safeAge <= 33 ? 0.0 : -0.7

  // Pequena diferenciação entre atletas do mesmo elenco (titulares vs reservas)
  const squadTierMod = (fnv1a(`${externalId}:tier`) % 5 - 2) * 0.45 + (isCaptain ? 0.6 : 0)
  const notorietyMod = hasWikidata ? 0.25 : -0.35

  const base = repBase + tierAdjust + ageOverallMod + squadTierMod + notorietyMod

  const isGK = pos === 'GK'

  const attrKeys = [
    'finishing', 'short_passing', 'long_passing', 'crossing', 'dribbling',
    'first_touch', 'ball_control', 'heading', 'marking', 'tackling',
    'technique', 'free_kicks', 'penalties', 'corners',
    'decisions', 'vision', 'positioning', 'concentration', 'composure',
    'teamwork', 'determination', 'leadership', 'anticipation', 'creativity',
    'aggression', 'consistency',
    'pace', 'acceleration', 'strength', 'stamina', 'agility',
    'balance', 'jumping', 'natural_fitness',
  ]

  const attrs = {}

  for (const key of attrKeys) {
    let val = base + (profile[key] ?? 0) + deterministicOffset(externalId, key, 1)

    // Efeitos realistas de idade
    if (['pace', 'acceleration', 'agility'].includes(key)) {
      if (safeAge <= 22) val += 1.0
      else if (safeAge >= 32) val -= (safeAge - 30) * 0.65
    }
    if (['decisions', 'composure', 'positioning', 'leadership', 'concentration'].includes(key)) {
      if (safeAge <= 20) val -= 1.0
      else if (safeAge >= 29) val += 1.0
    }
    if (key === 'leadership' && isCaptain) val += 2.5

    // Teto realista por divisão (evita 19-20 na Série D)
    const maxCap = divisionTier === 1 ? 19 : divisionTier === 2 ? 17 : divisionTier === 3 ? 15 : 14
    attrs[key] = Math.min(maxCap, clamp20(val))
  }

  // Atributos específicos de goleiro (8)
  const gkKeys = [
    'gk_reflexes', 'gk_positioning', 'gk_rushing_out', 'gk_one_on_ones',
    'gk_penalties', 'gk_aerial_reach', 'gk_distribution', 'gk_handling',
  ]
  const gkCap = divisionTier === 1 ? 19 : divisionTier === 2 ? 17 : divisionTier === 3 ? 15 : 14

  for (const key of gkKeys) {
    if (isGK) {
      const val = base + (profile[key] ?? 1) + deterministicOffset(externalId, key, 1)
      attrs[key] = Math.min(gkCap, clamp20(val))
    } else {
      attrs[key] = clamp20(1 + (fnv1a(`${externalId}:${key}`) % 3))
    }
  }

  // Colunas legadas sincronizadas
  attrs.passing = clamp20((attrs.short_passing * 0.65 + attrs.long_passing * 0.35))
  attrs.goalkeeping = isGK
    ? clamp20((attrs.gk_reflexes + attrs.gk_positioning + attrs.gk_handling) / 3)
    : attrs.gk_reflexes

  const overall = calculatePositionOverall(pos, attrs)

  // Potencial coerente com idade e margem de evolução
  let potential = overall
  if (safeAge <= 19) potential = Math.min(94, overall + 10 + (fnv1a(`${externalId}:pot`) % 7))
  else if (safeAge <= 21) potential = Math.min(92, overall + 6 + (fnv1a(`${externalId}:pot`) % 6))
  else if (safeAge <= 24) potential = Math.min(90, overall + 3 + (fnv1a(`${externalId}:pot`) % 4))
  else if (safeAge <= 27) potential = Math.min(89, overall + (fnv1a(`${externalId}:pot`) % 3))
  else potential = overall

  // Valor de mercado (EUR base) e salário mensal coerentes
  const ageValueFactor =
    safeAge <= 22 ? 1.25 : safeAge <= 27 ? 1.1 : safeAge <= 30 ? 0.85 : safeAge <= 33 ? 0.5 : 0.25
  const rawValue = Math.pow(Math.max(1, overall - 42), 2.55) * 950 * ageValueFactor
  const value = Math.max(50000, Math.round(rawValue / 10000) * 10000)
  const wage = Math.max(1500, Math.round((value * 0.0085) / 500) * 500)

  return {
    attributes: attrs,
    overall,
    potential,
    value,
    wage,
  }
}
