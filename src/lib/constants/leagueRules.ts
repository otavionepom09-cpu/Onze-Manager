// Regras oficiais de classificação, acesso, rebaixamento e vagas continentais
// de todas as ligas cadastradas no Onze Manager.

export interface TableZone {
  id: string
  label: string
  shortBadge: string
  /** 1-indexed inclusive start position (use negative to count from bottom, e.g. -4 = last 4) */
  from: number
  /** 1-indexed inclusive end position (ignored if from < 0) */
  to: number
  /** Vertical indicator bar color */
  barClass: string
  /** Subtle row tint */
  rowClass: string
  /** Badge style */
  badgeClass: string
  /** Legend swatch color */
  dotClass: string
}

export interface LeagueRuleSet {
  zones: TableZone[]
  cupQualificationNote?: string
  preliminaryNote?: string
}

const ZONE_STYLES = {
  greenBright: {
    barClass: 'bg-emerald-500',
    rowClass: 'bg-emerald-500/[0.06]',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  greenDark: {
    barClass: 'bg-teal-600',
    rowClass: 'bg-teal-600/[0.07]',
    badgeClass: 'border-teal-500/40 bg-teal-600/20 text-teal-300',
    dotClass: 'bg-teal-600',
  },
  blue: {
    barClass: 'bg-sky-500',
    rowClass: 'bg-sky-500/[0.06]',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    dotClass: 'bg-sky-500',
  },
  indigo: {
    barClass: 'bg-indigo-500',
    rowClass: 'bg-indigo-500/[0.06]',
    badgeClass: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
    dotClass: 'bg-indigo-500',
  },
  red: {
    barClass: 'bg-red-500',
    rowClass: 'bg-red-500/[0.07]',
    badgeClass: 'border-red-500/40 bg-red-500/15 text-red-300',
    dotClass: 'bg-red-500',
  },
} as const

export function getLeagueRuleSet(
  leagueName: string,
  countryCode: string | null | undefined,
  tier: number | null | undefined,
  totalTeams: number
): LeagueRuleSet {
  const n = (leagueName || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const cc = (countryCode || '').toUpperCase()

  // ==================== BRASIL ====================
  if (cc === 'BRA' || n.includes('brasileiro')) {
    if (tier === 1 || n.includes('serie a')) {
      return {
        zones: [
          {
            id: 'libertadores',
            label: 'Copa Libertadores (Fase de Grupos)',
            shortBadge: 'LIB',
            from: 1,
            to: 4,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'pre-libertadores',
            label: 'Pré-Libertadores (Fase Preliminar)',
            shortBadge: 'PRÉ-LIB',
            from: 5,
            to: 6,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'sul-americana',
            label: 'Copa Sul-Americana',
            shortBadge: 'SULA',
            from: 7,
            to: 12,
            ...ZONE_STYLES.blue,
          },
          {
            id: 'relegation',
            label: 'Rebaixamento (Série B)',
            shortBadge: 'Z-4',
            from: -4,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Campeão da Copa do Brasil garante vaga direta na Fase de Grupos da Libertadores (abrindo G7/G8 se já estiver no G6). 13º ao 16º permanecem na Série A sem competição continental.',
        preliminaryNote:
          '5º e 6º disputam a Pré-Libertadores: os vencedores avançam à Fase Principal da Libertadores; os eliminados caem para a Copa Sul-Americana.',
      }
    }

    if (tier === 2 || n.includes('serie b')) {
      return {
        zones: [
          {
            id: 'promo-a',
            label: 'Acesso à Série A',
            shortBadge: 'SÉRIE A',
            from: 1,
            to: 4,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'relegation-c',
            label: 'Rebaixamento (Série C)',
            shortBadge: 'Z-4',
            from: -4,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Os 4 primeiros sobem diretamente para o Brasileirão Série A e os 4 últimos caem para a Série C.',
      }
    }

    if (tier === 3 || n.includes('serie c')) {
      return {
        zones: [
          {
            id: 'promo-b',
            label: 'Classificados ao Quadrangular (G4 Favorito)',
            shortBadge: 'G-4',
            from: 1,
            to: 4,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'quadrangular',
            label: 'Classificados ao Quadrangular do Acesso',
            shortBadge: 'G-8',
            from: 5,
            to: 8,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'relegation-d',
            label: 'Rebaixamento (Série D)',
            shortBadge: 'Z-4',
            from: -4,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Os 8 primeiros avançam aos quadrangulares decisivos (4 sobem à Série B); os 4 últimos são rebaixados à Série D.',
      }
    }

    // Série D
    return {
      zones: [
        {
          id: 'promo-c',
          label: 'Acesso à Série C (Semifinalistas)',
          shortBadge: 'SÉRIE C',
          from: 1,
          to: 4,
          ...ZONE_STYLES.greenBright,
        },
        {
          id: 'playoff-d',
          label: 'Zona de Classificação ao Mata-mata',
          shortBadge: 'MATA-MATA',
          from: 5,
          to: 8,
          ...ZONE_STYLES.greenDark,
        },
      ],
      cupQualificationNote:
        'Os 4 semifinalistas garantem acesso direto ao Campeonato Brasileiro Série C.',
    }
  }

  // ==================== ESPANHA ====================
  if (cc === 'ESP' || n.includes('laliga') || n.includes('federacion') || n.includes('segunda division')) {
    if (tier === 1 || n.includes('laliga')) {
      return {
        zones: [
          {
            id: 'ucl',
            label: 'UEFA Champions League (Fase Principal)',
            shortBadge: 'UCL',
            from: 1,
            to: 4,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'uel',
            label: 'UEFA Europa League',
            shortBadge: 'UEL',
            from: 5,
            to: 5,
            ...ZONE_STYLES.blue,
          },
          {
            id: 'uecl',
            label: 'UEFA Conference League (Play-off)',
            shortBadge: 'UECL',
            from: 6,
            to: 6,
            ...ZONE_STYLES.indigo,
          },
          {
            id: 'relegation',
            label: 'Rebaixamento (Segunda División)',
            shortBadge: 'DESC',
            from: -3,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Campeão da Copa del Rey classifica-se à UEFA Europa League (se já estiver no G5, a vaga passa ao 6º e a Conference ao 7º).',
      }
    }

    if (tier === 2 || n.includes('segunda division')) {
      return {
        zones: [
          {
            id: 'promo-laliga',
            label: 'Acesso Direto à LaLiga',
            shortBadge: 'LALIGA',
            from: 1,
            to: 2,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'playoff-laliga',
            label: 'Play-offs de Acesso à LaLiga',
            shortBadge: 'PLAY-OFF',
            from: 3,
            to: 6,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'relegation-1rfef',
            label: 'Rebaixamento (Primera Federación)',
            shortBadge: 'DESC',
            from: -4,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Campeão e vice sobem direto à LaLiga; 3º ao 6º disputam os Play-offs por 1 vaga; 4 últimos caem para a Primera Federación.',
      }
    }

    // Primera / Segunda / Tercera Federación
    return {
      zones: [
        {
          id: 'promo-es',
          label: 'Acesso Direto (Campeão)',
          shortBadge: 'ACESSO',
          from: 1,
          to: 1,
          ...ZONE_STYLES.greenBright,
        },
        {
          id: 'playoff-es',
          label: 'Play-offs de Acesso',
          shortBadge: 'PLAY-OFF',
          from: 2,
          to: 5,
          ...ZONE_STYLES.greenDark,
        },
        {
          id: 'relegation-es',
          label: 'Zona de Rebaixamento',
          shortBadge: 'DESC',
          from: -4,
          to: totalTeams,
          ...ZONE_STYLES.red,
        },
      ],
      cupQualificationNote:
        'O líder sobe diretamente; 2º ao 5º disputam os Play-offs de Acesso da RFEF.',
    }
  }

  // ==================== INGLATERRA ====================
  if (
    cc === 'ENG' ||
    n.includes('premier league') ||
    n.includes('championship') ||
    n.includes('league one') ||
    n.includes('league two') ||
    n.includes('national league')
  ) {
    if (tier === 1 || n.includes('premier league')) {
      return {
        zones: [
          {
            id: 'ucl',
            label: 'UEFA Champions League (Fase Principal)',
            shortBadge: 'UCL',
            from: 1,
            to: 4,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'uel',
            label: 'UEFA Europa League',
            shortBadge: 'UEL',
            from: 5,
            to: 5,
            ...ZONE_STYLES.blue,
          },
          {
            id: 'uecl',
            label: 'UEFA Conference League (Play-off)',
            shortBadge: 'UECL',
            from: 6,
            to: 6,
            ...ZONE_STYLES.indigo,
          },
          {
            id: 'relegation',
            label: 'Rebaixamento (Championship)',
            shortBadge: 'REL',
            from: -3,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          'Campeão da FA Cup vai à UEFA Europa League; Campeão da EFL Cup vai aos Play-offs da UEFA Conference League.',
      }
    }

    if (tier === 2 || n.includes('championship')) {
      return {
        zones: [
          {
            id: 'promo-pl',
            label: 'Acesso Direto à Premier League',
            shortBadge: 'PL',
            from: 1,
            to: 2,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'playoff-pl',
            label: 'Play-offs de Acesso (Wembley)',
            shortBadge: 'PLAY-OFF',
            from: 3,
            to: 6,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'relegation-l1',
            label: 'Rebaixamento (League One)',
            shortBadge: 'REL',
            from: -3,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
        cupQualificationNote:
          '1º e 2º sobem direto à Premier League; 3º ao 6º disputam os Play-offs em Wembley.',
      }
    }

    if (tier === 3 || n.includes('league one')) {
      return {
        zones: [
          {
            id: 'promo-ch',
            label: 'Acesso Direto à Championship',
            shortBadge: 'ACESSO',
            from: 1,
            to: 2,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'playoff-ch',
            label: 'Play-offs de Acesso',
            shortBadge: 'PLAY-OFF',
            from: 3,
            to: 6,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'relegation-l2',
            label: 'Rebaixamento (League Two)',
            shortBadge: 'REL',
            from: -4,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
      }
    }

    if (tier === 4 || n.includes('league two')) {
      return {
        zones: [
          {
            id: 'promo-l1',
            label: 'Acesso Direto à League One',
            shortBadge: 'ACESSO',
            from: 1,
            to: 3,
            ...ZONE_STYLES.greenBright,
          },
          {
            id: 'playoff-l1',
            label: 'Play-offs de Acesso',
            shortBadge: 'PLAY-OFF',
            from: 4,
            to: 7,
            ...ZONE_STYLES.greenDark,
          },
          {
            id: 'relegation-nl',
            label: 'Rebaixamento (National League)',
            shortBadge: 'REL',
            from: -2,
            to: totalTeams,
            ...ZONE_STYLES.red,
          },
        ],
      }
    }

    // National League
    return {
      zones: [
        {
          id: 'promo-l2',
          label: 'Acesso Direto à League Two',
          shortBadge: 'ACESSO',
          from: 1,
          to: 1,
          ...ZONE_STYLES.greenBright,
        },
        {
          id: 'playoff-l2',
          label: 'Play-offs de Acesso',
          shortBadge: 'PLAY-OFF',
          from: 2,
          to: 7,
          ...ZONE_STYLES.greenDark,
        },
        {
          id: 'relegation-nl',
          label: 'Rebaixamento (Divisões Regionais)',
          shortBadge: 'REL',
          from: -4,
          to: totalTeams,
          ...ZONE_STYLES.red,
        },
      ],
    }
  }

  // ==================== ITÁLIA (SERIE A / SERIE B) ====================
  if (cc === 'ITA') {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-ita', label: 'Acesso Direto à Serie A', shortBadge: 'SERIE A', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-ita', label: 'Play-offs de Acesso (3º ao 8º)', shortBadge: 'PLAY-OFF', from: 3, to: 8, ...ZONE_STYLES.greenDark },
          { id: 'rel-ita', label: 'Rebaixamento (Serie C)', shortBadge: 'DESC', from: -3, to: totalTeams, ...ZONE_STYLES.red },
        ],
        cupQualificationNote: '1º e 2º sobem direto à Serie A; 3º ao 8º disputam os Play-offs italianos por 1 vaga. 3 últimos caem à Serie C.',
      }
    }
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 4, ...ZONE_STYLES.greenBright },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 5, to: 5, ...ZONE_STYLES.blue },
        { id: 'uecl', label: 'UEFA Conference League', shortBadge: 'UECL', from: 6, to: 6, ...ZONE_STYLES.indigo },
        { id: 'rel', label: 'Rebaixamento (Serie B)', shortBadge: 'Z-3', from: -3, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: 'Campeão da Coppa Italia garante vaga na UEFA Europa League. Supercoppa Italiana reúne os melhores da Serie A e Coppa Italia.',
    }
  }

  // ==================== ALEMANHA (BUNDESLIGA / 2. BUNDESLIGA / 3. LIGA) ====================
  if (cc === 'GER') {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-ger', label: tier === 2 ? 'Acesso Direto à Bundesliga' : 'Acesso Direto à 2. Bundesliga', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-ger', label: 'Play-off de Acesso (Relegation)', shortBadge: 'PLAY-OFF', from: 3, to: 3, ...ZONE_STYLES.greenDark },
          { id: 'rel-ger', label: 'Rebaixamento Direto', shortBadge: 'DESC', from: tier === 2 ? -2 : -4, to: totalTeams, ...ZONE_STYLES.red },
        ],
        cupQualificationNote: '1º e 2º sobem direto; o 3º disputa o Play-off de acesso (ida e volta) contra o 16º da divisão superior.',
      }
    }
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 4, ...ZONE_STYLES.greenBright },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 5, to: 5, ...ZONE_STYLES.blue },
        { id: 'uecl', label: 'UEFA Conference League (Play-off)', shortBadge: 'UECL', from: 6, to: 6, ...ZONE_STYLES.indigo },
        { id: 'relegation-po', label: 'Play-off de Permanência (16º)', shortBadge: 'PLAY-OUT', from: 16, to: 16, ...ZONE_STYLES.greenDark },
        { id: 'rel', label: 'Rebaixamento Direto (2. Bundesliga)', shortBadge: 'Z-2', from: -2, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: 'Campeão da DFB-Pokal vai à UEFA Europa League e disputa a DFL-Supercup contra o campeão da Bundesliga.',
    }
  }

  // ==================== FRANÇA (LIGUE 1 / LIGUE 2 / NATIONAL) ====================
  if (cc === 'FRA') {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-fra', label: 'Acesso Direto', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-fra', label: 'Play-offs de Acesso (Barrages)', shortBadge: 'PLAY-OFF', from: 3, to: 5, ...ZONE_STYLES.greenDark },
          { id: 'rel-fra', label: 'Zona de Rebaixamento', shortBadge: 'DESC', from: -2, to: totalTeams, ...ZONE_STYLES.red },
        ],
        cupQualificationNote: '1º e 2º sobem direto; 3º ao 5º disputam os Barrages de acesso.',
      }
    }
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 3, ...ZONE_STYLES.greenBright },
        { id: 'ucl-qual', label: 'Play-off da UEFA Champions League', shortBadge: 'PRÉ-UCL', from: 4, to: 4, ...ZONE_STYLES.greenDark },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 5, to: 5, ...ZONE_STYLES.blue },
        { id: 'uecl', label: 'UEFA Conference League', shortBadge: 'UECL', from: 6, to: 6, ...ZONE_STYLES.indigo },
        { id: 'playout-fra', label: 'Play-off de Permanência (16º)', shortBadge: 'PLAY-OUT', from: 16, to: 16, ...ZONE_STYLES.greenDark },
        { id: 'rel', label: 'Rebaixamento Direto (Ligue 2)', shortBadge: 'Z-2', from: -2, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: 'Campeão da Coupe de France vai à UEFA Europa League e disputa o Trophée des Champions contra o campeão da Ligue 1.',
    }
  }

  // ==================== PORTUGAL (PRIMEIRA LIGA / LIGA 2 / LIGA 3) ====================
  if (cc === 'POR') {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-por', label: 'Acesso Direto', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-por', label: 'Play-off de Acesso (3º)', shortBadge: 'PLAY-OFF', from: 3, to: 3, ...ZONE_STYLES.greenDark },
          { id: 'rel-por', label: 'Zona de Rebaixamento', shortBadge: 'DESC', from: -2, to: totalTeams, ...ZONE_STYLES.red },
        ],
        cupQualificationNote: '1º e 2º sobem direto; o 3º disputa o Play-off contra o 16º da divisão superior.',
      }
    }
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 1, ...ZONE_STYLES.greenBright },
        { id: 'ucl-qual', label: 'Play-off da UEFA Champions League', shortBadge: 'PRÉ-UCL', from: 2, to: 2, ...ZONE_STYLES.greenDark },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 3, to: 3, ...ZONE_STYLES.blue },
        { id: 'uecl', label: 'UEFA Conference League', shortBadge: 'UECL', from: 4, to: 4, ...ZONE_STYLES.indigo },
        { id: 'playout-por', label: 'Play-off de Permanência (16º)', shortBadge: 'PLAY-OUT', from: 16, to: 16, ...ZONE_STYLES.greenDark },
        { id: 'rel', label: 'Rebaixamento Direto (Liga Portugal 2)', shortBadge: 'DESC', from: -2, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: 'Campeão da Taça de Portugal vai à UEFA Europa League e disputa a Supertaça Cândido de Oliveira.',
    }
  }

  // ==================== PAÍSES BAIXOS (EREDIVISIE / EERSTE DIVISIE) ====================
  if (cc === 'NED') {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-ned', label: 'Acesso Direto à Eredivisie', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-ned', label: 'Play-offs de Acesso', shortBadge: 'PLAY-OFF', from: 3, to: 8, ...ZONE_STYLES.greenDark },
        ],
        cupQualificationNote: '1º e 2º sobem diretamente à Eredivisie; 3º ao 8º disputam os Play-offs de Acesso.',
      }
    }
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 2, ...ZONE_STYLES.greenBright },
        { id: 'ucl-qual', label: 'Play-off da UEFA Champions League', shortBadge: 'PRÉ-UCL', from: 3, to: 3, ...ZONE_STYLES.greenDark },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 4, to: 4, ...ZONE_STYLES.blue },
        { id: 'uecl', label: 'Play-offs da Conference League', shortBadge: 'UECL', from: 5, to: 8, ...ZONE_STYLES.indigo },
        { id: 'playout-ned', label: 'Play-off de Permanência (16º)', shortBadge: 'PLAY-OUT', from: 16, to: 16, ...ZONE_STYLES.greenDark },
        { id: 'rel', label: 'Rebaixamento Direto (Eerste Divisie)', shortBadge: 'DESC', from: -2, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: 'Campeão da KNVB Beker garante vaga na UEFA Europa League e disputa a Johan Cruyff Shield (Supercopa).',
    }
  }

  // ==================== ARÁBIA SAUDITA & JAPÃO (CHAMPIONS LEAGUE) ====================
  if (['KSA', 'JPN'].includes(cc)) {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-as', label: 'Acesso Direto à 1ª Divisão', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-as', label: 'Play-offs de Acesso', shortBadge: 'PLAY-OFF', from: 3, to: 6, ...ZONE_STYLES.greenDark },
        ],
        cupQualificationNote: 'Os 2 primeiros sobem direto à elite; 3º ao 6º disputam os Play-offs.',
      }
    }
    const cupName = cc === 'KSA' ? "King's Cup" : "Emperor's Cup"
    const superName = cc === 'KSA' ? 'Saudi Super Cup' : 'Japanese Super Cup'
    return {
      zones: [
        { id: 'ucl', label: 'UEFA Champions League (Fase Principal)', shortBadge: 'UCL', from: 1, to: 2, ...ZONE_STYLES.greenBright },
        { id: 'ucl-qual', label: 'Play-off da Champions League', shortBadge: 'PRÉ-UCL', from: 3, to: 3, ...ZONE_STYLES.greenDark },
        { id: 'uel', label: 'UEFA Europa League', shortBadge: 'UEL', from: 4, to: 4, ...ZONE_STYLES.blue },
        { id: 'rel', label: 'Zona de Rebaixamento', shortBadge: 'Z-3', from: -3, to: totalTeams, ...ZONE_STYLES.red },
      ],
      cupQualificationNote: `Campeão da ${cupName} garante vaga na Champions League e disputa a ${superName} contra o campeão da liga.`,
    }
  }

  // ==================== AMÉRICAS (ARG, MEX, USA, COL, URU, CHI -> LIBERTADORES) ====================
  if (['ARG', 'MEX', 'USA', 'COL', 'URU', 'CHI'].includes(cc)) {
    if (tier && tier >= 2) {
      return {
        zones: [
          { id: 'promo-am', label: 'Acesso Direto à 1ª Divisão', shortBadge: 'ACESSO', from: 1, to: 2, ...ZONE_STYLES.greenBright },
          { id: 'playoff-am', label: 'Play-offs de Acesso', shortBadge: 'PLAY-OFF', from: 3, to: 6, ...ZONE_STYLES.greenDark },
          { id: 'relegation-am', label: 'Zona de Rebaixamento', shortBadge: 'DESC', from: -2, to: totalTeams, ...ZONE_STYLES.red },
        ],
        cupQualificationNote: 'Os melhores avançam à 1ª Divisão nacional.',
      }
    }

    const cupLabels: Record<string, { cup: string; supercup: string }> = {
      ARG: { cup: 'Copa Argentina', supercup: 'Supercopa Argentina' },
      MEX: { cup: 'Copa MX', supercup: 'Campeón de Campeones' },
      USA: { cup: 'US Open Cup', supercup: 'MLS Supercup' },
      COL: { cup: 'Copa Colombia', supercup: 'Superliga Colombiana' },
      URU: { cup: 'Copa AUF Uruguay', supercup: 'Supercopa Uruguaya' },
      CHI: { cup: 'Copa Chile', supercup: 'Supercopa de Chile' },
    }
    const info = cupLabels[cc] || { cup: 'Copa Nacional', supercup: 'Supercopa Nacional' }

    const noRelegation = cc === 'USA' || cc === 'MEX'
    const libEnd = cc === 'ARG' || cc === 'MEX' || cc === 'USA' ? 3 : 2
    const preLibEnd = cc === 'COL' || cc === 'URU' ? 4 : libEnd + 1
    const sulaStart = preLibEnd + 1
    const sulaEnd = cc === 'ARG' ? 9 : cc === 'CHI' ? 7 : 8
    const relCount = cc === 'URU' ? -3 : -2

    return {
      zones: [
        { id: 'libertadores', label: 'Copa Libertadores (Fase de Grupos)', shortBadge: 'LIB', from: 1, to: libEnd, ...ZONE_STYLES.greenBright },
        { id: 'pre-libertadores', label: 'Pré-Libertadores (Fase Preliminar)', shortBadge: 'PRÉ-LIB', from: libEnd + 1, to: preLibEnd, ...ZONE_STYLES.greenDark },
        { id: 'sul-americana', label: 'Copa Sul-Americana (Fase de Grupos)', shortBadge: 'SULA', from: sulaStart, to: sulaEnd, ...ZONE_STYLES.blue },
        ...(noRelegation
          ? []
          : [{ id: 'relegation', label: `Rebaixamento (${Math.abs(relCount)} clubes)`, shortBadge: 'DESC', from: relCount, to: totalTeams, ...ZONE_STYLES.red }]),
      ],
      cupQualificationNote: noRelegation
        ? `Liga sem rebaixamento direto (regra oficial ${cc === 'USA' ? 'MLS' : 'Liga MX'}). Campeão da ${info.cup} garante vaga direta na Copa Libertadores e disputa a ${info.supercup}.`
        : `Campeão da ${info.cup} garante vaga direta na Copa Libertadores e disputa a ${info.supercup} contra o campeão nacional.`,
      preliminaryNote: `Classificados da zona PRÉ-LIB disputam a Pré-Libertadores (vencedores avançam à Fase de Grupos da Libertadores; eliminados caem para a Fase de Grupos da Sul-Americana).`,
    }
  }

  // ==================== PADRÃO INTERNACIONAL ====================
  return {
    zones: [
      {
        id: 'continental',
        label: 'Classificação Continental',
        shortBadge: 'CONT',
        from: 1,
        to: 4,
        ...ZONE_STYLES.greenBright,
      },
      {
        id: 'relegation',
        label: 'Zona de Rebaixamento',
        shortBadge: 'Z-3',
        from: -3,
        to: totalTeams,
        ...ZONE_STYLES.red,
      },
    ],
  }
}

/**
 * Retorna a zona correspondente a uma posição (1-indexed) na tabela.
 */
export function getZoneForPosition(
  position: number,
  totalTeams: number,
  ruleSet: LeagueRuleSet
): TableZone | null {
  for (const z of ruleSet.zones) {
    if (z.from < 0) {
      const startFromBottom = Math.max(1, totalTeams + z.from + 1)
      if (position >= startFromBottom && position <= totalTeams) {
        return z
      }
    } else if (position >= z.from && position <= z.to) {
      return z
    }
  }
  return null
}
