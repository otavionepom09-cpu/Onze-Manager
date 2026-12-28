export type AttributeCategory = 'technical' | 'physical' | 'mental' | 'goalkeeping'

export interface PlayerAttributesFM {
  // Técnicos (11)
  finishing: number
  passing: number
  crossing: number
  dribbling: number
  marking: number
  tackling: number
  heading: number
  first_touch: number
  technique: number
  free_kicks: number
  penalties: number
  // Físicos (7)
  pace: number
  acceleration: number
  strength: number
  stamina: number
  agility: number
  jumping: number
  balance: number
  // Mentais (9)
  decisions: number
  concentration: number
  positioning: number
  anticipation: number
  teamwork: number
  determination: number
  leadership: number
  composure: number
  vision: number
  // Goleiro (1)
  goalkeeping: number
}

export const ATTRIBUTE_LABELS_PT: Record<keyof PlayerAttributesFM, string> = {
  finishing: 'Finalização',
  passing: 'Passe',
  crossing: 'Cruzamento',
  dribbling: 'Drible',
  marking: 'Marcação',
  tackling: 'Desarme',
  heading: 'Cabeceio',
  first_touch: 'Primeiro toque',
  technique: 'Técnica',
  free_kicks: 'Faltas',
  penalties: 'Pênaltis',
  pace: 'Velocidade',
  acceleration: 'Aceleração',
  strength: 'Força',
  stamina: 'Resistência',
  agility: 'Agilidade',
  jumping: 'Impulsão',
  balance: 'Equilíbrio',
  decisions: 'Decisões',
  concentration: 'Concentração',
  positioning: 'Posicionamento',
  anticipation: 'Antecipação',
  teamwork: 'Trabalho em equipe',
  determination: 'Determinação',
  leadership: 'Liderança',
  composure: 'Compostura',
  vision: 'Visão de jogo',
  goalkeeping: 'Reflexos / GK',
}

export const ATTRIBUTE_GROUPS: Record<AttributeCategory, (keyof PlayerAttributesFM)[]> = {
  technical: [
    'finishing',
    'passing',
    'crossing',
    'dribbling',
    'marking',
    'tackling',
    'heading',
    'first_touch',
    'technique',
    'free_kicks',
    'penalties',
  ],
  physical: ['pace', 'acceleration', 'strength', 'stamina', 'agility', 'jumping', 'balance'],
  mental: [
    'decisions',
    'concentration',
    'positioning',
    'anticipation',
    'teamwork',
    'determination',
    'leadership',
    'composure',
    'vision',
  ],
  goalkeeping: ['goalkeeping'],
}

export const PLAYABLE_COUNTRY_CODES = ['BRA', 'ESP', 'ENG'] as const
export type PlayableCountryCode = (typeof PLAYABLE_COUNTRY_CODES)[number]

export const POSITION_GROUPS = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MID: ['DM', 'CM', 'LM', 'RM', 'AM'],
  ATT: ['LW', 'RW', 'CF', 'ST'],
} as const
