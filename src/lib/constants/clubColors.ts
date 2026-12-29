/**
 * Paleta oficial dinâmica por clube para tematizar o banner, sidebar e acentos
 * de toda a carreira conforme as cores reais do clube escolhido.
 */

export interface ClubTheme {
  primary: string      // cor principal (ex: #18181b para Corinthians, #dc2626 para Flamengo/SPFC)
  secondary: string    // cor secundária (ex: #f8fafc para Corinthians, #111111 para Flamengo)
  tertiary?: string    // 3ª cor opcional (ex: #ffffff para SPFC/Fluminense)
  accentText: string   // cor legível sobre fundo escuro
  bannerGradient: string
  stripeCss: string
}

const PRESET_CLUB_THEMES: [RegExp, ClubTheme][] = [
  // BRASIL
  [/corinthians/i, {
    primary: '#18181b', secondary: '#f8fafc', accentText: '#f8fafc',
    bannerGradient: 'linear-gradient(135deg, #09090b 0%, #27272a 52%, #0a0a0c 100%)',
    stripeCss: 'linear-gradient(90deg, #ffffff 0%, #a1a1aa 50%, #ffffff 100%)',
  }],
  [/s[aã]o paulo/i, {
    primary: '#dc2626', secondary: '#111111', tertiary: '#ffffff', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #991b1b 0%, #18181b 55%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #ffffff 50%, #111111 100%)',
  }],
  [/flamengo/i, {
    primary: '#dc2626', secondary: '#09090b', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #b91c1c 0%, #18181b 55%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #111111 50%, #dc2626 100%)',
  }],
  [/palmeiras|goi[aá]s|coritiba|chapecoense|am[eé]rica-mg|guarani|juventude/i, {
    primary: '#15803d', secondary: '#f8fafc', accentText: '#4ade80',
    bannerGradient: 'linear-gradient(135deg, #14532d 0%, #166534 45%, #07130d 100%)',
    stripeCss: 'linear-gradient(90deg, #16a34a 0%, #ffffff 50%, #16a34a 100%)',
  }],
  [/santos|botafogo|vasco|atl[eé]tico-mg|atletico mineiro|ponte preta|cear[aá]|abc|figueirense/i, {
    primary: '#18181b', secondary: '#f8fafc', accentText: '#e4e4e7',
    bannerGradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 48%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #f8fafc 0%, #27272a 50%, #f8fafc 100%)',
  }],
  [/gr[eê]mio|cruzeiro|bahia|fortaleza|ava[ií]|paysandu|remo|s[aã]o bento/i, {
    primary: '#0284c7', secondary: '#0f172a', tertiary: '#ffffff', accentText: '#38bdf8',
    bannerGradient: 'linear-gradient(135deg, #0369a1 0%, #0f172a 58%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #0ea5e9 0%, #ffffff 50%, #0f172a 100%)',
  }],
  [/internacional|athletico|vit[oó]ria|sport|n[aá]utico|vila nova|crb|bragantino|portuguesa/i, {
    primary: '#b91c1c', secondary: '#f8fafc', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #991b1b 0%, #450a0a 55%, #0c0a0d 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #ffffff 50%, #dc2626 100%)',
  }],
  [/fluminense/i, {
    primary: '#7f1d1d', secondary: '#15803d', tertiary: '#ffffff', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #7f1d1d 0%, #14532d 52%, #090d12 100%)',
    stripeCss: 'linear-gradient(90deg, #991b1b 0%, #ffffff 50%, #15803d 100%)',
  }],
  [/crici[uú]ma|mirassol|novorizontino|amazonas/i, {
    primary: '#ca8a04', secondary: '#111111', accentText: '#facc15',
    bannerGradient: 'linear-gradient(135deg, #854d0e 0%, #1c1917 55%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #eab308 0%, #111111 50%, #eab308 100%)',
  }],
  // ESPANHA
  [/real madrid/i, {
    primary: '#e2e8f0', secondary: '#d4af37', accentText: '#fde68a',
    bannerGradient: 'linear-gradient(135deg, #334155 0%, #1e293b 50%, #0b1120 100%)',
    stripeCss: 'linear-gradient(90deg, #ffffff 0%, #d4af37 50%, #ffffff 100%)',
  }],
  [/barcelona/i, {
    primary: '#1d4ed8', secondary: '#991b1b', accentText: '#60a5fa',
    bannerGradient: 'linear-gradient(135deg, #1e3a8a 0%, #7f1d1d 55%, #090d16 100%)',
    stripeCss: 'linear-gradient(90deg, #2563eb 0%, #dc2626 50%, #facc15 100%)',
  }],
  [/atl[eé]tico de madrid|athletic|sevilla|osassuna|osasuna|mallorca|girona|rayo/i, {
    primary: '#dc2626', secondary: '#1e3a8a', tertiary: '#ffffff', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #991b1b 0%, #1e3a8a 58%, #090d16 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #ffffff 50%, #1d4ed8 100%)',
  }],
  [/betis/i, {
    primary: '#15803d', secondary: '#ffffff', accentText: '#4ade80',
    bannerGradient: 'linear-gradient(135deg, #166534 0%, #14532d 50%, #07120c 100%)',
    stripeCss: 'linear-gradient(90deg, #16a34a 0%, #ffffff 50%, #16a34a 100%)',
  }],
  [/villarreal|las palmas|c[aá]diz/i, {
    primary: '#ca8a04', secondary: '#1e3a8a', accentText: '#facc15',
    bannerGradient: 'linear-gradient(135deg, #a16207 0%, #1e293b 58%, #090d16 100%)',
    stripeCss: 'linear-gradient(90deg, #facc15 0%, #1e3a8a 50%, #facc15 100%)',
  }],
  [/real sociedad|celta|getafe|espanyol|alav[eé]s|legan[eé]s|deportivo|m[aá]laga/i, {
    primary: '#0284c7', secondary: '#ffffff', accentText: '#38bdf8',
    bannerGradient: 'linear-gradient(135deg, #0369a1 0%, #1e3a8a 55%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #0284c7 0%, #ffffff 50%, #0284c7 100%)',
  }],
  // INGLATERRA
  [/arsenal|liverpool|manchester united|nottingham|southampton|brentford|bournemouth|sunderland|middlesbrough/i, {
    primary: '#dc2626', secondary: '#f8fafc', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #991b1b 0%, #450a0a 52%, #0a0a0e 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #ffffff 50%, #dc2626 100%)',
  }],
  [/manchester city/i, {
    primary: '#38bdf8', secondary: '#0c4a6e', accentText: '#7dd3fc',
    bannerGradient: 'linear-gradient(135deg, #0284c7 0%, #0c4a6e 52%, #070d18 100%)',
    stripeCss: 'linear-gradient(90deg, #38bdf8 0%, #ffffff 50%, #0284c7 100%)',
  }],
  [/chelsea|everton|leicester|ipswich|brighton|crystal palace|millwall|coventry|birmingham/i, {
    primary: '#1d4ed8', secondary: '#f8fafc', accentText: '#60a5fa',
    bannerGradient: 'linear-gradient(135deg, #1e40af 0%, #172554 55%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #2563eb 0%, #ffffff 50%, #2563eb 100%)',
  }],
  [/tottenham|fulham|newcastle|derby|notts|preston|swansea|leeds/i, {
    primary: '#1e293b', secondary: '#f8fafc', accentText: '#e2e8f0',
    bannerGradient: 'linear-gradient(135deg, #1e293b 0%, #0f172a 55%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #ffffff 0%, #334155 50%, #ffffff 100%)',
  }],
  [/aston villa|west ham|burnley/i, {
    primary: '#7f1d1d', secondary: '#38bdf8', accentText: '#fda4af',
    bannerGradient: 'linear-gradient(135deg, #7f1d1d 0%, #0c4a6e 58%, #090d16 100%)',
    stripeCss: 'linear-gradient(90deg, #9f1239 0%, #38bdf8 50%, #9f1239 100%)',
  }],
  [/wolverhampton|wolves|watford|norwich|hull/i, {
    primary: '#d97706', secondary: '#111111', accentText: '#fbbf24',
    bannerGradient: 'linear-gradient(135deg, #b45309 0%, #18181b 55%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #f59e0b 0%, #111111 50%, #f59e0b 100%)',
  }],
]

const FALLBACK_PALETTES: ClubTheme[] = [
  {
    primary: '#1d4ed8', secondary: '#f8fafc', accentText: '#60a5fa',
    bannerGradient: 'linear-gradient(135deg, #1e3a8a 0%, #0f172a 55%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #2563eb 0%, #ffffff 50%, #2563eb 100%)',
  },
  {
    primary: '#b91c1c', secondary: '#18181b', accentText: '#f87171',
    bannerGradient: 'linear-gradient(135deg, #991b1b 0%, #18181b 55%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #dc2626 0%, #18181b 50%, #dc2626 100%)',
  },
  {
    primary: '#18181b', secondary: '#f8fafc', accentText: '#e4e4e7',
    bannerGradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 50%, #09090b 100%)',
    stripeCss: 'linear-gradient(90deg, #ffffff 0%, #27272a 50%, #ffffff 100%)',
  },
  {
    primary: '#15803d', secondary: '#f8fafc', accentText: '#4ade80',
    bannerGradient: 'linear-gradient(135deg, #14532d 0%, #0f172a 55%, #070b14 100%)',
    stripeCss: 'linear-gradient(90deg, #16a34a 0%, #ffffff 50%, #16a34a 100%)',
  },
]

export function getClubTheme(clubName?: string | null): ClubTheme {
  const name = (clubName || '').trim()
  for (const [regex, theme] of PRESET_CLUB_THEMES) {
    if (regex.test(name)) return theme
  }
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length]
}
