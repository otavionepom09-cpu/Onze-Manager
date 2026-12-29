export type AttributeCategory = 'technical' | 'mental' | 'physical' | 'goalkeeping'

export interface PlayerAttributesFM {
  // Técnicos (14)
  finishing: number
  short_passing?: number
  long_passing?: number
  passing: number
  crossing: number
  dribbling: number
  first_touch: number
  ball_control?: number
  heading: number
  marking: number
  tackling: number
  technique: number
  free_kicks: number
  penalties: number
  corners?: number
  // Mentais (12)
  decisions: number
  vision: number
  positioning: number
  concentration: number
  composure: number
  teamwork: number
  determination: number
  leadership: number
  anticipation: number
  creativity?: number
  aggression?: number
  consistency?: number
  // Físicos (8)
  pace: number
  acceleration: number
  strength: number
  stamina: number
  agility: number
  balance: number
  jumping: number
  natural_fitness?: number
  // Goleiro (8 específicos + legado goalkeeping)
  goalkeeping: number
  gk_reflexes?: number
  gk_positioning?: number
  gk_rushing_out?: number
  gk_one_on_ones?: number
  gk_penalties?: number
  gk_aerial_reach?: number
  gk_distribution?: number
  gk_handling?: number
}

export const ATTRIBUTE_LABELS_PT: Record<keyof PlayerAttributesFM, string> = {
  finishing: 'Finalização',
  short_passing: 'Passe curto',
  long_passing: 'Passe longo',
  passing: 'Passe',
  crossing: 'Cruzamento',
  dribbling: 'Drible',
  first_touch: 'Primeiro toque',
  ball_control: 'Controle de bola',
  heading: 'Cabeceio',
  marking: 'Marcação',
  tackling: 'Desarme',
  technique: 'Técnica',
  free_kicks: 'Cobrança de faltas',
  penalties: 'Pênaltis',
  corners: 'Escanteios',
  decisions: 'Decisões',
  vision: 'Visão de jogo',
  positioning: 'Posicionamento',
  concentration: 'Concentração',
  composure: 'Compostura',
  teamwork: 'Trabalho em equipe',
  determination: 'Determinação',
  leadership: 'Liderança',
  anticipation: 'Antecipação',
  creativity: 'Criatividade',
  aggression: 'Agressividade',
  consistency: 'Consistência',
  pace: 'Velocidade',
  acceleration: 'Aceleração',
  strength: 'Força',
  stamina: 'Resistência',
  agility: 'Agilidade',
  balance: 'Equilíbrio',
  jumping: 'Impulsão',
  natural_fitness: 'Condição física',
  goalkeeping: 'Goleiro (Geral)',
  gk_reflexes: 'Reflexos',
  gk_positioning: 'Posicionamento (GK)',
  gk_rushing_out: 'Saídas do gol',
  gk_one_on_ones: 'Um contra um',
  gk_penalties: 'Defesa de pênaltis',
  gk_aerial_reach: 'Jogo aéreo',
  gk_distribution: 'Reposição',
  gk_handling: 'Controle / Pegada',
}

export const ATTRIBUTE_GROUPS: Record<AttributeCategory, (keyof PlayerAttributesFM)[]> = {
  technical: [
    'finishing',
    'short_passing',
    'long_passing',
    'crossing',
    'dribbling',
    'first_touch',
    'ball_control',
    'heading',
    'marking',
    'tackling',
    'technique',
    'free_kicks',
    'penalties',
    'corners',
  ],
  mental: [
    'decisions',
    'vision',
    'positioning',
    'concentration',
    'composure',
    'teamwork',
    'determination',
    'leadership',
    'anticipation',
    'creativity',
    'aggression',
    'consistency',
  ],
  physical: [
    'pace',
    'acceleration',
    'strength',
    'stamina',
    'agility',
    'balance',
    'jumping',
    'natural_fitness',
  ],
  goalkeeping: [
    'gk_reflexes',
    'gk_positioning',
    'gk_rushing_out',
    'gk_one_on_ones',
    'gk_penalties',
    'gk_aerial_reach',
    'gk_distribution',
    'gk_handling',
  ],
}

export const POSITION_LABELS_PT: Record<string, string> = {
  GK: 'Goleiro',
  RB: 'Lateral-direito',
  LB: 'Lateral-esquerdo',
  CB: 'Zagueiro',
  DM: 'Volante',
  CM: 'Meio-campista central',
  AM: 'Meia ofensivo',
  RW: 'Ponta-direita',
  LW: 'Ponta-esquerda',
  CF: 'Segundo atacante',
  ST: 'Centroavante',
}

export const PLAYABLE_COUNTRY_CODES = ['BRA', 'ESP', 'ENG'] as const
export type PlayableCountryCode = (typeof PLAYABLE_COUNTRY_CODES)[number]

export const POSITION_GROUPS = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MID: ['DM', 'CM', 'LM', 'RM', 'AM'],
  ATT: ['LW', 'RW', 'CF', 'ST'],
} as const
