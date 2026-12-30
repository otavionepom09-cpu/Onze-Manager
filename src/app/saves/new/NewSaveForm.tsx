'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Globe2,
  Image as ImageIcon,
  Loader2,
  Palette,
  Search,
  Settings2,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { formatCurrencyCompact, formatCurrencyEUR } from '@/lib/formatters'
import {
  ClubCrest,
  saveCustomClubCrest,
  type CrestPattern,
  type CrestShape,
  type CustomCrestConfig,
} from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { ManagerAvatar, ManagerLicenseCard3D } from '@/components/domain/ManagerAvatar'
import {
  CUSTOM_AVATAR_STORAGE_KEY,
  DEFAULT_MANAGER_3D_CONFIG,
  encodeManager3DConfig,
  encodeProAvatarKey,
  generate2DAvatarFrom3D,
  LICENSE_FRAMES,
  MANAGER_ARCHETYPES,
  type LicenseFrame,
} from '@/lib/avatar/managerAvatar'
import {
  FREE_AGENT_LEGENDS,
  getRealManagerForClub,
} from '@/lib/constants/realClubManagers'
import { createSave } from './actions'

interface Country {
  id: string
  name: string
  code: string
  continent: string
  reputation: number
  is_playable: boolean
  flag_code: string | null
  calendar_type: string
}

interface DivisionRule {
  competition_id: string
  format_type: string
  num_teams: number
  promotion_spots: number
  relegation_spots: number
  playoff_spots: number
  is_official_rule: boolean
  rule_source_note: string
}

interface Division {
  id: string
  country_id: string | null
  name: string
  slug: string | null
  tier: number | null
  reputation: number
  clubCount: number
  rule: DivisionRule | null
}

interface Cup {
  id: string
  country_id: string | null
  name: string
}

interface Club {
  id: string
  country_id: string | null
  default_competition_id: string | null
  name: string
  short_name: string | null
  city: string | null
  state_code: string | null
  stadium_name: string | null
  stadium_capacity: number | null
  reputation: number
  finance_balance: number
  squadAvg: number
  squadCount: number
}

interface Props {
  countries: Country[]
  divisions: Division[]
  cups: Cup[]
  clubs: Club[]
  initialChallenge?: string | null
}

const CHALLENGE_PRESETS: Record<
  string,
  {
    title: string
    desc: string
    briefing: string
    rulesBadge: string
    exp: 'AMATEUR' | 'SEMI_PRO' | 'PROFESSIONAL' | 'INTERNATIONAL'
    diff: 'EASY' | 'NORMAL' | 'HARD' | 'LEGEND'
    market: 'REALISTIC' | 'ACCESSIBLE'
    countryCode?: string
    tier?: number
  }
> = {
  'serie-d': {
    title: 'Desafio: Milagre da Série D',
    desc: 'Um clube da 4ª divisão brasileira foi sorteado para você começar com reputação amadora e chegar à Libertadores!',
    briefing: 'Missão Oficial: subir da Série D até a Série A e classificar o clube para a Copa Libertadores com orçamento enxuto.',
    rulesBadge: 'Clube Série D Sorteado · Rep. Amadora',
    exp: 'AMATEUR',
    diff: 'HARD',
    market: 'REALISTIC',
    countryCode: 'BRA',
    tier: 4,
  },
  'financial-crisis': {
    title: 'Desafio: Crise Financeira & Transfer Ban',
    desc: 'Um clube em grave crise financeira foi sorteado para você! Você começa com caixa NEGATIVO, Transfer Ban ativo e dívida no banco.',
    briefing: 'Missão Oficial: equilibrar a folha salarial, renegociar e quitar a dívida no Onze Capital Bank para derrubar o Transfer Ban antes de perder pontos!',
    rulesBadge: 'Caixa Negativo · Transfer Ban Ativo · Dívida Bancária',
    exp: 'PROFESSIONAL',
    diff: 'LEGEND',
    market: 'REALISTIC',
    countryCode: 'BRA',
    tier: 3,
  },
  'youth-project': {
    title: 'Desafio: Projeto Base Sub-21 (5★)',
    desc: 'Um clube formador foi sorteado! O foco da diretoria é revelar e evoluir jogadores Sub-21 e vendê-los com lucro para crescer.',
    briefing: 'Missão Oficial: investir na Academia de Base (começa Nível 3) e na Comissão Técnica 5★ para transformar jovens em vendas milionárias e títulos!',
    rulesBadge: 'Base Nível 3 · Foco Total em Joias Sub-21',
    exp: 'SEMI_PRO',
    diff: 'NORMAL',
    market: 'REALISTIC',
  },
  'world-dominance': {
    title: 'Desafio: Rumo ao Super Mundial da FIFA',
    desc: 'Um clube grande (mas não o topo absoluto da cadeia alimentar) foi sorteado para desafiar os gigantes e vencer o Super Mundial (€ 40M)!',
    briefing: 'Missão Oficial: conquistar a Liga Nacional, o torneio Continental (Libertadores ou Champions) e levantar o Super Mundial de Clubes da FIFA!',
    rulesBadge: 'Clube Grande Sorteado · Meta: Super Mundial € 40M',
    exp: 'INTERNATIONAL',
    diff: 'HARD',
    market: 'REALISTIC',
  },
}

const WORLD_DOMINANCE_CLUBS = [
  'Corinthians',
  'Flamengo',
  'Palmeiras',
  'São Paulo',
  'Atlético de Madrid',
  'Arsenal',
  'Borussia Dortmund',
  'Inter Milan',
  'AC Milan',
  'Benfica',
  'River Plate',
  'Boca Juniors',
  'Napoli',
  'AS Roma',
  'FC Porto',
]

function pickRandomClubForChallenge(
  slug: string | null | undefined,
  clubs: Club[],
  divisions: Division[],
  countries: Country[],
  excludeClubId?: string
): Club | null {
  if (!slug) return null
  const braId = countries.find((c) => c.code === 'BRA')?.id
  let pool: Club[] = []

  if (slug === 'serie-d') {
    const serieD = divisions.find((d) => d.country_id === braId && d.tier === 4)
    pool = clubs.filter((c) => c.default_competition_id === serieD?.id)
  } else if (slug === 'financial-crisis') {
    const serieC = divisions.find((d) => d.country_id === braId && d.tier === 3)
    const serieB = divisions.find((d) => d.country_id === braId && d.tier === 2)
    pool = clubs.filter(
      (c) => c.default_competition_id === serieC?.id || c.default_competition_id === serieB?.id
    )
  } else if (slug === 'youth-project') {
    pool = clubs.filter((c) => c.default_competition_id && c.reputation >= 66 && c.reputation <= 78)
  } else if (slug === 'world-dominance') {
    pool = clubs.filter((c) =>
      WORLD_DOMINANCE_CLUBS.some((n) => c.name.toLowerCase() === n.toLowerCase())
    )
    if (pool.length === 0) {
      pool = clubs.filter((c) => c.default_competition_id && c.reputation >= 78 && c.reputation <= 88)
    }
  }

  const filtered = excludeClubId ? pool.filter((c) => c.id !== excludeClubId) : pool
  const list = filtered.length > 0 ? filtered : pool
  if (list.length === 0) return null
  return list[Math.floor(Math.random() * list.length)]
}

const BRAZIL_FEDERATIONS = [
  { code: 'AC', name: 'Acre (FFAC)' }, { code: 'AL', name: 'Alagoas (FAF)' },
  { code: 'AP', name: 'Amapá (FAF)' }, { code: 'AM', name: 'Amazonas (FAF)' },
  { code: 'BA', name: 'Bahia (FBF)' }, { code: 'CE', name: 'Ceará (FCF)' },
  { code: 'DF', name: 'Distrito Federal (FFDF)' }, { code: 'ES', name: 'Espírito Santo (FES)' },
  { code: 'GO', name: 'Goiás (FGF)' }, { code: 'MA', name: 'Maranhão (FMF)' },
  { code: 'MT', name: 'Mato Grosso (FMF)' }, { code: 'MS', name: 'Mato Grosso do Sul (FFMS)' },
  { code: 'MG', name: 'Minas Gerais (FMF)' }, { code: 'PA', name: 'Pará (FPF)' },
  { code: 'PB', name: 'Paraíba (FPF)' }, { code: 'PR', name: 'Paraná (FPF)' },
  { code: 'PE', name: 'Pernambuco (FPF)' }, { code: 'PI', name: 'Piauí (FFP)' },
  { code: 'RJ', name: 'Rio de Janeiro (FERJ)' }, { code: 'RN', name: 'Rio Grande do Norte (FNF)' },
  { code: 'RS', name: 'Rio Grande do Sul (FGF)' }, { code: 'RO', name: 'Rondônia (FFER)' },
  { code: 'RR', name: 'Roraima (FRF)' }, { code: 'SC', name: 'Santa Catarina (FCF)' },
  { code: 'SP', name: 'São Paulo (FPF)' }, { code: 'SE', name: 'Sergipe (FSF)' },
  { code: 'TO', name: 'Tocantins (FTF)' },
]

interface CustomClubPlayerDraft {
  name: string
  pos: string
  age: number
}

const DEFAULT_CUSTOM_SQUAD: CustomClubPlayerDraft[] = [
  { name: 'Gabriel Rocha', pos: 'GK', age: 21 },
  { name: 'Rafael Mendes', pos: 'GK', age: 19 },
  { name: 'Lucas Ferreira', pos: 'CB', age: 23 },
  { name: 'Matheus Costa', pos: 'CB', age: 20 },
  { name: 'Thiago Ribeiro', pos: 'CB', age: 26 },
  { name: 'Bruno Almeida', pos: 'RB', age: 22 },
  { name: 'Felipe Santos', pos: 'LB', age: 21 },
  { name: 'Caio Oliveira', pos: 'DM', age: 20 },
  { name: 'Diego Pereira', pos: 'DM', age: 24 },
  { name: 'Gustavo Lima', pos: 'CM', age: 19 },
  { name: 'Henrique Souza', pos: 'CM', age: 22 },
  { name: 'Pedro Carvalho', pos: 'AM', age: 18 },
  { name: 'Vinícius Gomes', pos: 'AM', age: 21 },
  { name: 'Igor Martins', pos: 'RW', age: 20 },
  { name: 'João Barbosa', pos: 'LW', age: 19 },
  { name: 'Danilo Araújo', pos: 'ST', age: 22 },
  { name: 'Kaio Teixeira', pos: 'ST', age: 18 },
  { name: 'André Cardoso', pos: 'ST', age: 27 },
]

const STEPS = [
  { id: 1, title: 'País', icon: Globe2 },
  { id: 2, title: 'Divisão', icon: Trophy },
  { id: 3, title: 'Clube', icon: Shield },
  { id: 4, title: 'Treinador', icon: User },
  { id: 5, title: 'Configurações', icon: Settings2 },
  { id: 6, title: 'Confirmar', icon: CheckCircle2 },
]

const EXPERIENCE_OPTIONS = [
  {
    value: 'AMATEUR',
    label: 'Amador / Ex-atleta Regional',
    rep: 15,
    desc: 'Começo desafiador. Menor paciência da diretoria e mais difícil atrair estrelas.',
  },
  {
    value: 'SEMI_PRO',
    label: 'Treinador Semiprofissional',
    rep: 30,
    desc: 'Experiência equilibrada em divisões de acesso e futebol estadual.',
  },
  {
    value: 'PROFESSIONAL',
    label: 'Treinador Profissional',
    rep: 50,
    desc: 'Respeitado no cenário nacional, boa margem com diretoria e jogadores.',
  },
  {
    value: 'INTERNATIONAL',
    label: 'Ex-atleta Internacional',
    rep: 70,
    desc: 'Alta reputação inicial para liderar vestiários estrelados.',
  },
] as const

const DIFFICULTY_OPTIONS = [
  { value: 'EASY', label: 'Acessível', desc: 'Diretoria mais paciente e margem de erro maior.' },
  { value: 'NORMAL', label: 'Equilibrada', desc: 'Experiência padrão recomendada do Onze Manager.' },
  { value: 'HARD', label: 'Exigente', desc: 'Metas rígidas, cobrança alta por resultados.' },
  { value: 'LEGEND', label: 'Lenda', desc: 'Pressão máxima em cada rodada e avaliação da diretoria.' },
] as const

const MARKET_OPTIONS = [
  {
    value: 'REALISTIC',
    label: 'Mercado Realista',
    desc: 'Negociações exigentes, valores coerentes e maior resistência dos clubes.',
  },
  {
    value: 'ACCESSIBLE',
    label: 'Mercado Facilitado',
    desc: 'Maior flexibilidade em negociações sem alterar os atributos reais dos jogadores.',
  },
] as const

function getBoardObjective(clubRep: number, avgRep: number): string {
  const diff = clubRep - avgRep
  if (diff >= 5) return 'Lutar pelo título'
  if (diff >= 1) return 'Brigar pela parte de cima / acesso'
  if (diff >= -3) return 'Meio de tabela seguro'
  return 'Evitar o rebaixamento'
}

function getFormatLabel(formatType: string | undefined): string {
  switch (formatType) {
    case 'ROUND_ROBIN':
      return 'Pontos corridos'
    case 'GROUPS_AND_KNOCKOUT':
      return 'Grupos + Mata-mata'
    case 'KNOCKOUT':
      return 'Eliminatória'
    default:
      return 'Liga'
  }
}

function repToExperience(rep: number): (typeof EXPERIENCE_OPTIONS)[number]['value'] {
  if (rep >= 78) return 'INTERNATIONAL'
  if (rep >= 62) return 'PROFESSIONAL'
  if (rep >= 45) return 'SEMI_PRO'
  return 'AMATEUR'
}

export function NewSaveForm({ countries, divisions, cups, clubs, initialChallenge }: Props) {
  const router = useRouter()
  const activeChallenge = initialChallenge ? CHALLENGE_PRESETS[initialChallenge] || null : null
  const [step, setStep] = useState(1)
  const [isPending, startTransition] = useTransition()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const playableCountries = useMemo(() => {
    const withLeagues = countries.filter((c) =>
      divisions.some((d) => d.country_id === c.id && d.clubCount > 0)
    )
    const priority = ['BRA', 'ESP', 'ENG', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'ARG', 'MEX', 'USA', 'KSA', 'COL', 'URU', 'CHI', 'JPN']
    return [...withLeagues].sort((a, b) => {
      const ia = priority.indexOf(a.code)
      const ib = priority.indexOf(b.code)
      if (ia !== -1 && ib !== -1) return ia - ib
      if (ia !== -1) return -1
      if (ib !== -1) return 1
      return b.reputation - a.reputation
    })
  }, [countries, divisions])
  const defaultBrazil = playableCountries.find((c) => c.code === 'BRA')?.id || playableCountries[0]?.id || ''
  const initialChallengeClub = useMemo(
    () => pickRandomClubForChallenge(initialChallenge, clubs, divisions, countries),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialChallenge]
  )

  // Steps 1-3: World selection (no modo desafio, já entra com país, divisão e clube sorteados!)
  const [selectedCountryId, setSelectedCountryId] = useState(
    initialChallengeClub?.country_id || ''
  )
  const [selectedDivisionId, setSelectedDivisionId] = useState(
    initialChallengeClub?.default_competition_id || ''
  )
  const [selectedClubId, setSelectedClubId] = useState(initialChallengeClub?.id || '')
  const [clubSearch, setClubSearch] = useState('')

  // Modo: Fundar Meu Próprio Clube (sempre na divisão mais baixa do país!)
  const [isCustomClubMode, setIsCustomClubMode] = useState(false)
  const [customClubName, setCustomClubName] = useState('')
  const [customClubShort, setCustomClubShort] = useState('')
  const [customClubState, setCustomClubState] = useState('SP')
  const [customStadiumName, setCustomStadiumName] = useState('')
  const [customStadiumCap, setCustomStadiumCap] = useState('8000')
  const [customBudgetEur, setCustomBudgetEur] = useState('400000')
  const [customClubPlayers, setCustomClubPlayers] = useState<CustomClubPlayerDraft[]>(DEFAULT_CUSTOM_SQUAD)
  const [crestMode, setCrestMode] = useState<'DESIGN' | 'UPLOAD'>('DESIGN')
  const [customCrestImage, setCustomCrestImage] = useState<string | null>(null)
  const [crestPrimary, setCrestPrimary] = useState('#10b981')
  const [crestSecondary, setCrestSecondary] = useState('#0f172a')
  const [crestAccent, setCrestAccent] = useState('#facc15')
  const [crestShape, setCrestShape] = useState<CrestShape>('shield')
  const [crestPattern, setCrestPattern] = useState<CrestPattern>('vertical_stripes')
  const crestFileInputRef = useRef<HTMLInputElement | null>(null)

  const activeCustomCrest: CustomCrestConfig = useMemo(() => {
    if (crestMode === 'UPLOAD' && customCrestImage) {
      return { type: 'IMAGE', dataUrl: customCrestImage }
    }
    return {
      type: 'SVG',
      primary: crestPrimary,
      secondary: crestSecondary,
      accent: crestAccent,
      shape: crestShape,
      pattern: crestPattern,
      short: (customClubShort.trim() || customClubName.trim().replace(/[^A-Za-z]/g, '').slice(0, 3) || 'CLB')
        .toUpperCase()
        .slice(0, 3),
    }
  }, [crestMode, customCrestImage, crestPrimary, crestSecondary, crestAccent, crestShape, crestPattern, customClubShort, customClubName])

  const handleCrestUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 160
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, size, size)
        const scale = Math.min(size / img.width, size / img.height)
        const dw = img.width * scale
        const dh = img.height * scale
        const dx = (size - dw) / 2
        const dy = (size - dh) / 2
        ctx.drawImage(img, dx, dy, dw, dh)
        const dataUrl = canvas.toDataURL('image/png')
        setCustomCrestImage(dataUrl)
        setCrestMode('UPLOAD')
      }
      if (typeof reader.result === 'string') {
        img.src = reader.result
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleRemoveCrestImage = () => {
    setCustomCrestImage(null)
    if (crestFileInputRef.current) {
      crestFileInputRef.current.value = ''
    }
  }

  // Se veio de um desafio e já sorteou o clube, pula direto para Etapa 4 (Treinador)
  useEffect(() => {
    if (initialChallengeClub && step === 1) {
      setStep(4)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRerollChallengeClub = () => {
    const nextClub = pickRandomClubForChallenge(
      initialChallenge,
      clubs,
      divisions,
      countries,
      selectedClubId
    )
    if (nextClub) {
      setSelectedCountryId(nextClub.country_id || '')
      setSelectedDivisionId(nextClub.default_competition_id || '')
      setSelectedClubId(nextClub.id)
    }
  }

  // Step 4: Trainer Mode (Real Club Manager vs Custom Manager)
  const [managerMode, setManagerMode] = useState<'REAL_CLUB' | 'REAL_FREE_AGENT' | 'CUSTOM'>('REAL_CLUB')
  const [selectedLegendIdx, setSelectedLegendIdx] = useState<number>(0)
  const [customName, setCustomName] = useState('')
  const [nationalityCountryId, setNationalityCountryId] = useState(defaultBrazil)
  const [customAge, setCustomAge] = useState('35')
  const [experienceLevel, setExperienceLevel] = useState<(typeof EXPERIENCE_OPTIONS)[number]['value']>(
    activeChallenge?.exp || 'SEMI_PRO'
  )
  const [frameId, setFrameId] = useState<LicenseFrame['id']>('emerald')
  const [archetypeId, setArchetypeId] = useState<number>(0)
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Step 5: Settings + Optional Custom Player ("Criar Meu Jogador")
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTY_OPTIONS)[number]['value']>(
    activeChallenge?.diff || 'NORMAL'
  )
  const [marketMode, setMarketMode] = useState<(typeof MARKET_OPTIONS)[number]['value']>(
    activeChallenge?.market || 'REALISTIC'
  )
  const [createMyPlayer, setCreateMyPlayer] = useState(false)
  const [myPlayerName, setMyPlayerName] = useState('')
  const [myPlayerPos, setMyPlayerPos] = useState('ST')
  const [myPlayerAge, setMyPlayerAge] = useState('17')
  const [myPlayerFoot, setMyPlayerFoot] = useState<'RIGHT' | 'LEFT' | 'BOTH'>('RIGHT')
  const [myPlayerHeight, setMyPlayerHeight] = useState('178')
  const [myPlayerCountryId, setMyPlayerCountryId] = useState(defaultBrazil)
  const [myPlayerClubId, setMyPlayerClubId] = useState<string>('') // '' = mesmo clube do treinador

  const selectedCountry = countries.find((c) => c.id === selectedCountryId) || null
  const countryDivisions = useMemo(
    () => divisions.filter((d) => d.country_id === selectedCountryId),
    [divisions, selectedCountryId]
  )
  const selectedDivision = divisions.find((d) => d.id === selectedDivisionId) || null
  const divisionClubs = useMemo(
    () => clubs.filter((c) => c.default_competition_id === selectedDivisionId),
    [clubs, selectedDivisionId]
  )
  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase()
    if (!q) return divisionClubs
    return divisionClubs.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.city || '').toLowerCase().includes(q)
    )
  }, [divisionClubs, clubSearch])
  const divisionAvgRep = useMemo(() => {
    if (divisionClubs.length === 0) return 60
    return divisionClubs.reduce((acc, c) => acc + c.reputation, 0) / divisionClubs.length
  }, [divisionClubs])
  const selectedClub = clubs.find((c) => c.id === selectedClubId) || null

  // Técnico real do clube selecionado (Transfermarkt / 2026)
  const clubRealManager = useMemo(() => {
    if (!selectedClub) return null
    return getRealManagerForClub(
      selectedClub.name,
      selectedClub.reputation,
      selectedCountry?.code || 'BRA'
    )
  }, [selectedClub, selectedCountry])

  const selectedLegend = FREE_AGENT_LEGENDS[selectedLegendIdx] || FREE_AGENT_LEGENDS[0]

  // Dados efetivos do treinador que serão enviados ao criar a carreira
  const effectiveManagerName =
    managerMode === 'REAL_CLUB'
      ? clubRealManager?.name || 'Técnico Real'
      : managerMode === 'REAL_FREE_AGENT'
      ? selectedLegend.name
      : customName.trim()

  const effectiveAge =
    managerMode === 'REAL_CLUB'
      ? String(clubRealManager?.age || 46)
      : managerMode === 'REAL_FREE_AGENT'
      ? String(selectedLegend.age)
      : customAge

  const effectiveExperience: (typeof EXPERIENCE_OPTIONS)[number]['value'] =
    managerMode === 'REAL_CLUB'
      ? repToExperience(clubRealManager?.rep || 70)
      : managerMode === 'REAL_FREE_AGENT'
      ? repToExperience(selectedLegend.rep)
      : experienceLevel

  const effectiveNationalityId = useMemo(() => {
    if (managerMode === 'CUSTOM') return nationalityCountryId
    const targetCountryName =
      managerMode === 'REAL_CLUB' ? clubRealManager?.country || '' : selectedLegend.country
    const match = countries.find(
      (c) => c.name.toLowerCase() === targetCountryName.toLowerCase()
    )
    return match?.id || selectedCountryId || defaultBrazil
  }, [managerMode, nationalityCountryId, clubRealManager, selectedLegend, countries, selectedCountryId, defaultBrazil])

  const selectedNationality = countries.find((c) => c.id === effectiveNationalityId) || null
  const selectedExperience =
    EXPERIENCE_OPTIONS.find((e) => e.value === effectiveExperience) || EXPERIENCE_OPTIONS[1]
  const activeArchetype = MANAGER_ARCHETYPES[archetypeId] || MANAGER_ARCHETYPES[0]

  const fallbackPortrait = useMemo(
    () =>
      generate2DAvatarFrom3D(
        { ...DEFAULT_MANAGER_3D_CONFIG, frame: frameId, archetype: archetypeId },
        Number(effectiveAge) || 40
      ),
    [frameId, archetypeId, effectiveAge]
  )

  const avatarKey =
    managerMode === 'CUSTOM' && customPhotoUrl
      ? encodeProAvatarKey('custom', frameId)
      : encodeManager3DConfig({
          ...DEFAULT_MANAGER_3D_CONFIG,
          frame: frameId,
          archetype: archetypeId,
        })

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = Math.max(0, (img.height - minSide) * 0.25)
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
        try {
          window.localStorage.setItem(CUSTOM_AVATAR_STORAGE_KEY, dataUrl)
        } catch {
          // ignore storage quota errors
        }
        setCustomPhotoUrl(dataUrl)
      }
      if (typeof reader.result === 'string') {
        img.src = reader.result
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const canAdvance = () => {
    if (step === 1) return !!selectedCountryId
    if (step === 2) return !!selectedDivisionId
    if (step === 3) {
      if (isCustomClubMode) {
        return (
          customClubName.trim().length >= 3 &&
          customStadiumName.trim().length >= 3 &&
          !!selectedClubId &&
          customClubPlayers.every((p) => p.name.trim().length >= 2)
        )
      }
      return !!selectedClubId
    }
    if (step === 4) {
      if (managerMode === 'CUSTOM') {
        const parsedAge = Number(customAge)
        return customName.trim().length >= 3 && !!nationalityCountryId && parsedAge >= 20 && parsedAge <= 80
      }
      return effectiveManagerName.length >= 3
    }
    return true
  }

  const handleNext = () => {
    if (!canAdvance()) return
    setErrorMsg(null)
    setStep((s) => Math.min(6, s + 1))
  }

  const handleBack = () => {
    setErrorMsg(null)
    setStep((s) => Math.max(1, s - 1))
  }

  const handleCountrySelect = (countryId: string) => {
    setSelectedCountryId(countryId)
    setSelectedDivisionId('')
    setSelectedClubId('')
    setIsCustomClubMode(false)
    setClubSearch('')
  }

  const handleDivisionSelect = (divisionId: string) => {
    setSelectedDivisionId(divisionId)
    setSelectedClubId('')
    setIsCustomClubMode(false)
    setClubSearch('')
  }

  const handleStartCustomClub = () => {
    if (countryDivisions.length === 0) return
    // Sempre começa obrigatoriamente na divisão mais inferior possível do país!
    const lowestDiv = [...countryDivisions].sort((a, b) => (b.tier || 1) - (a.tier || 1))[0]
    const slotClub = clubs.find((c) => c.default_competition_id === lowestDiv.id)
    setSelectedDivisionId(lowestDiv.id)
    setSelectedClubId(slotClub?.id || '')
    setIsCustomClubMode(true)
    setStep(3)
  }

  const handleConfirm = () => {
    setErrorMsg(null)
    const fd = new FormData()
    fd.set('managerName', effectiveManagerName)
    fd.set('nationalityCountryId', effectiveNationalityId)
    fd.set('age', effectiveAge)
    fd.set('experienceLevel', effectiveExperience)
    fd.set('avatarKey', avatarKey)
    fd.set(
      'appearanceConfig',
      JSON.stringify({
        mode: managerMode,
        archetype: archetypeId,
        frame: frameId,
        age: Number(effectiveAge) || 40,
      })
    )
    fd.set('clubId', selectedClubId)
    fd.set('difficulty', difficulty)
    fd.set('marketMode', marketMode)
    if (initialChallenge) {
      fd.set('challengeSlug', initialChallenge)
    }
    if (isCustomClubMode && customClubName.trim().length >= 3) {
      saveCustomClubCrest(customClubName.trim(), activeCustomCrest)
      fd.set(
        'customClubJson',
        JSON.stringify({
          name: customClubName.trim(),
          shortName: (customClubShort.trim() || customClubName.trim().slice(0, 3)).toUpperCase().slice(0, 3),
          countryId: selectedCountryId,
          stateCode: selectedCountry?.code === 'BRA' ? customClubState : null,
          stadiumName: customStadiumName.trim() || `Arena ${customClubName.trim()}`,
          stadiumCapacity: Math.max(3000, Math.min(15000, Number(customStadiumCap) || 8000)),
          budgetEur: Math.max(150000, Math.min(800000, Number(customBudgetEur) || 400000)),
          players: customClubPlayers.map((p) => ({
            name: p.name.trim(),
            pos: p.pos,
            age: Math.max(16, Math.min(38, Number(p.age) || 20)),
          })),
        })
      )
    }
    if (createMyPlayer && myPlayerName.trim().length >= 2) {
      fd.set(
        'customPlayerJson',
        JSON.stringify({
          fullName: myPlayerName.trim(),
          position: myPlayerPos,
          age: Math.max(16, Math.min(20, Number(myPlayerAge) || 17)),
          preferredFoot: myPlayerFoot,
          heightCm: Math.max(158, Math.min(208, Number(myPlayerHeight) || 178)),
          overall: 65,
          potential: 99,
          countryId: myPlayerCountryId || defaultBrazil,
          clubId: myPlayerClubId || selectedClubId,
        })
      )
    }

    startTransition(async () => {
      try {
        const result = await createSave(fd)
        if (!result.success) {
          setErrorMsg(result.error)
          return
        }
        router.push(`/play/${result.saveId}`)
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Erro ao criar carreira. Tente novamente.'
        )
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Header + Progress */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2">
              <Trophy className="h-7 w-7 text-primary" />
              Nova Carreira
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Escolha seu clube e decida entre comandar com o técnico real do clube ou criar o seu próprio perfil.
            </p>
          </div>
          <Link href="/saves">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              Carreiras
            </Button>
          </Link>
        </div>

        {activeChallenge && (
          <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-emerald-500/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                  Modo Desafio Oficial Ativado
                </div>
                <div className="font-black text-lg">{activeChallenge.title}</div>
                <div className="text-xs text-foreground/85 mt-0.5">{activeChallenge.briefing}</div>
              </div>
              <Badge className="bg-amber-500/20 text-amber-200 border-amber-500/40 shrink-0 w-fit text-[11px]">
                {activeChallenge.rulesBadge}
              </Badge>
            </div>
            {selectedClub && (
              <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ClubCrest name={selectedClub.name} shortName={selectedClub.short_name} size={36} />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                      Clube Sorteado para o Desafio
                    </div>
                    <div className="font-black text-sm text-white">
                      {selectedClub.name} • {selectedDivision?.name || 'Liga Oficial'} ({selectedCountry?.name || ''})
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRerollChallengeClub}
                  className="text-xs font-bold shrink-0"
                >
                  Sortear Outro Clube
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon
            const active = s.id === step
            const done = s.id < step
            return (
              <div
                key={s.id}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary/15 text-primary'
                    : done
                    ? 'border-primary/40 bg-card/70 text-foreground'
                    : 'border-border/60 bg-card/30 text-muted-foreground'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {s.id}. {s.title}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <Card className="border-border bg-card/70 backdrop-blur">
        {/* STEP 1: PAÍS */}
        {step === 1 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 1 — Escolha o País ({playableCountries.length} países disponíveis)</CardTitle>
              <CardDescription>
                Selecione qualquer um dos 16 países do universo para iniciar sua trajetória com clubes e atletas reais.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 max-h-[58vh] overflow-y-auto pr-1">
              {playableCountries.map((country) => {
                const active = selectedCountryId === country.id
                const countryDivs = divisions.filter((d) => d.country_id === country.id)
                const countryClubs = clubs.filter((c) => c.country_id === country.id)
                const countryCups = cups.filter((c) => c.country_id === country.id)
                return (
                  <button
                    key={country.id}
                    type="button"
                    onClick={() => handleCountrySelect(country.id)}
                    className={`p-5 rounded-xl border text-left transition-all space-y-3 ${
                      active
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-border bg-background/40 hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <CountryFlag code={country.code} className="w-11 h-8 shadow-md" />
                      <Badge variant="outline">Rep. {country.reputation}</Badge>
                    </div>
                    <div>
                      <div className="text-xl font-bold">{country.name}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <Calendar className="h-3 w-3" />
                        {country.calendar_type === 'CALENDAR_YEAR'
                          ? 'Temporada Jan–Dez'
                          : 'Temporada Ago–Mai'}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-border/60 text-xs text-muted-foreground space-y-1">
                      <div className="flex justify-between">
                        <span>Divisões jogáveis</span>
                        <span className="font-semibold text-foreground">{countryDivs.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Clubes disponíveis</span>
                        <span className="font-semibold text-foreground">{countryClubs.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Copas nacionais</span>
                        <span className="font-semibold text-foreground">{countryCups.length}</span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </>
        )}

        {/* STEP 2: DIVISÃO */}
        {step === 2 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 2 — Escolha a Divisão ({selectedCountry?.name})</CardTitle>
              <CardDescription>
                Selecione em qual nível competitivo você quer começar — ou funde seu próprio clube do zero!
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Card Especial: Fundar Meu Próprio Clube */}
              {countryDivisions.length > 0 && (
                <button
                  type="button"
                  onClick={handleStartCustomClub}
                  className="w-full p-4 rounded-xl border-2 border-emerald-500/50 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-amber-500/10 text-left transition-all hover:border-emerald-400 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className="bg-emerald-500 text-slate-950 font-black">NOVO MODO</Badge>
                      <span className="font-black text-base text-white">✨ Fundar Meu Próprio Clube do Zero</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Crie o nome, estádio, federação estadual e até 27 jogadores do seu clube começando na última divisão de {selectedCountry?.name}!
                    </p>
                  </div>
                  <span className="text-xs font-black text-emerald-400 shrink-0">Criar Clube →</span>
                </button>
              )}

              {countryDivisions.map((div) => {
                const active = selectedDivisionId === div.id
                return (
                  <button
                    key={div.id}
                    type="button"
                    onClick={() => handleDivisionSelect(div.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      active
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-border bg-background/40 hover:border-primary/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary">{div.tier}ª Divisão</Badge>
                        <span className="font-bold text-base">{div.name}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {div.clubCount} clubes • {getFormatLabel(div.rule?.format_type)}
                        {div.rule?.promotion_spots ? ` • ${div.rule.promotion_spots} acesso(s)` : ''}
                        {div.rule?.relegation_spots ? ` • ${div.rule.relegation_spots} rebaixado(s)` : ''}
                      </p>
                    </div>
                    <div className="text-xs font-semibold text-primary shrink-0">
                      Rep. {div.reputation}
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </>
        )}

        {/* STEP 3: ESCOLHA DO CLUBE OU FUNDAÇÃO DO PRÓPRIO CLUBE */}
        {step === 3 && isCustomClubMode && (
          <>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-emerald-400" />
                    Fundar Meu Próprio Clube ({selectedCountry?.name})
                  </CardTitle>
                  <CardDescription>
                    Divisão inicial obrigatória: <strong className="text-primary">{selectedDivision?.name}</strong>
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsCustomClubMode(false)
                    setSelectedClubId('')
                  }}
                  className="text-xs"
                >
                  ← Escolher clube existente
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Explicação Oficial da Regra de Divisão Inferior */}
              <div className="p-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs text-amber-100 leading-relaxed">
                <strong>Regra Oficial das Federações:</strong> Todo clube recém-fundado começa obrigatoriamente na{' '}
                <strong>divisão mais baixa do país ({selectedDivision?.name})</strong>, com caixa enxuto e elenco inicial de <strong>60 OVR</strong>. Não é permitido comprar vaga na elite — cada acesso precisa ser conquistado em campo!
              </div>

              {/* Dados do Clube & Estádio */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Nome do seu clube</Label>
                  <Input
                    placeholder="Ex: EC Nova Esperança"
                    value={customClubName}
                    onChange={(e) => setCustomClubName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Sigla (3 letras)</Label>
                  <Input
                    maxLength={3}
                    placeholder="ENE"
                    value={customClubShort}
                    onChange={(e) => setCustomClubShort(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Nome do Estádio</Label>
                  <Input
                    placeholder="Ex: Arena Esperança"
                    value={customStadiumName}
                    onChange={(e) => setCustomStadiumName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Capacidade (3.000 a 15.000)</Label>
                  <Input
                    type="number"
                    min={3000}
                    max={15000}
                    value={customStadiumCap}
                    onChange={(e) => setCustomStadiumCap(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    Caixa Inicial (€ 150k a € 800k{selectedCountry?.code === 'BRA' ? ' · ≈ R$ 900k–4,8M' : ''})
                  </Label>
                  <Input
                    type="number"
                    min={150000}
                    max={800000}
                    step={50000}
                    value={customBudgetEur}
                    onChange={(e) => setCustomBudgetEur(e.target.value)}
                  />
                </div>

                {selectedCountry?.code === 'BRA' && (
                  <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                    <Label className="text-xs">Federação Estadual (define em qual dos 27 Estaduais seu clube será sorteado!)</Label>
                    <select
                      value={customClubState}
                      onChange={(e) => setCustomClubState(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {BRAZIL_FEDERATIONS.map((f) => (
                        <option key={f.code} value={f.code}>
                          {f.code} — {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Escudo do Clube: Upload (IA/PNG) ou Criador Integrado */}
              <div className="p-4 rounded-xl border border-border bg-background/40 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <Label className="text-sm font-bold flex items-center gap-1.5">
                      <Shield className="h-4 w-4 text-emerald-400" />
                      Escudo do Clube (Exclusivo da Sua Carreira)
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Suba um escudo pronto (ex: criado por IA em PNG/JPG) ou desenhe o seu próprio escudo agora mesmo. Isolado apenas no seu universo!
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-background/80 p-1 rounded-lg border border-border shrink-0">
                    <button
                      type="button"
                      onClick={() => setCrestMode('DESIGN')}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        crestMode === 'DESIGN'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Criar Escudo
                    </button>
                    <button
                      type="button"
                      onClick={() => setCrestMode('UPLOAD')}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        crestMode === 'UPLOAD'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Subir Imagem
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-[160px_1fr] items-center">
                  {/* Preview ao vivo */}
                  <div className="flex flex-col items-center justify-center p-4 rounded-xl border border-border/80 bg-slate-950/60 gap-2">
                    <ClubCrest
                      name={customClubName || 'Meu Clube'}
                      shortName={customClubShort || 'CLB'}
                      customCrest={activeCustomCrest}
                      size={88}
                    />
                    <span className="text-[11px] font-bold text-slate-300 text-center truncate max-w-[140px]">
                      {customClubName.trim() || 'Seu Clube'}
                    </span>
                  </div>

                  {crestMode === 'UPLOAD' ? (
                    <div className="space-y-3">
                      <input
                        ref={crestFileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleCrestUpload}
                        className="hidden"
                      />
                      <div className="p-4 rounded-xl border border-dashed border-border bg-background/50 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                            <ImageIcon className="h-5 w-5 text-emerald-400" />
                          </div>
                          <div>
                            <div className="text-xs font-bold">
                              {customCrestImage ? 'Escudo personalizado carregado!' : 'Envie seu escudo (PNG com fundo transparente recomendado)'}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              Aceita imagens criadas por IA, Canva ou Photoshop (PNG, JPG, WebP).
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => crestFileInputRef.current?.click()}
                            className="gap-1.5 text-xs font-bold"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            {customCrestImage ? 'Trocar Imagem' : 'Escolher Arquivo'}
                          </Button>
                          {customCrestImage && (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={handleRemoveCrestImage}
                              className="gap-1.5 text-xs font-bold"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Excluir Escudo
                            </Button>
                          )}
                        </div>
                      </div>
                      {!customCrestImage && (
                        <p className="text-[11px] text-muted-foreground">
                          Se preferir não enviar uma imagem agora, o escudo desenhado na aba <strong>Criar Escudo</strong> será usado automaticamente.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Formato do Escudo</Label>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(
                              [
                                { id: 'shield', label: 'Escudo' },
                                { id: 'circle', label: 'Circular' },
                                { id: 'classic', label: 'Clássico' },
                                { id: 'diamond', label: 'Diamante' },
                              ] as { id: CrestShape; label: string }[]
                            ).map((sh) => (
                              <button
                                key={sh.id}
                                type="button"
                                onClick={() => setCrestShape(sh.id)}
                                className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold transition-colors ${
                                  crestShape === sh.id
                                    ? 'border-primary bg-primary/15 text-primary'
                                    : 'border-border bg-background/50 text-muted-foreground hover:text-foreground'
                                }`}
                              >
                                {sh.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Padrão / Listras</Label>
                          <select
                            value={crestPattern}
                            onChange={(e) => setCrestPattern(e.target.value as CrestPattern)}
                            className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                          >
                            <option value="vertical_stripes">Listras Verticais</option>
                            <option value="horizontal_hoops">Listras Horizontais</option>
                            <option value="diagonal_sash">Faixa Diagonal</option>
                            <option value="halves">Metades (Bicolor)</option>
                            <option value="tricolor_band">Tricolor</option>
                            <option value="solid">Cor Sólida</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <label className="flex items-center gap-2 p-2 rounded-lg border border-border bg-background/50 cursor-pointer">
                          <input
                            type="color"
                            value={crestPrimary}
                            onChange={(e) => setCrestPrimary(e.target.value)}
                            className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold">Cor Principal</span>
                        </label>
                        <label className="flex items-center gap-2 p-2 rounded-lg border border-border bg-background/50 cursor-pointer">
                          <input
                            type="color"
                            value={crestSecondary}
                            onChange={(e) => setCrestSecondary(e.target.value)}
                            className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold">Cor Secundária</span>
                        </label>
                        <label className="flex items-center gap-2 p-2 rounded-lg border border-border bg-background/50 cursor-pointer">
                          <input
                            type="color"
                            value={crestAccent}
                            onChange={(e) => setCrestAccent(e.target.value)}
                            className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                          />
                          <span className="text-[11px] font-semibold">Detalhe / Borda</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Elenco Inicial (18 a 27 Jogadores · 60 OVR fixo · Potencial Oculto!) */}
              <div className="space-y-2.5 pt-2 border-t border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <Label className="text-sm font-bold">
                      Elenco Inicial ({customClubPlayers.length}/27 Jogadores · Todos iniciam com 60 OVR)
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Personalize nome, posição e idade (16 a 38 anos) de 18 até 27 atletas. O potencial de cada jogador é secreto e será descoberto em campo!
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-400">
                      Potencial Oculto
                    </Badge>
                    {customClubPlayers.length < 27 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setCustomClubPlayers((prev) =>
                            prev.length >= 27
                              ? prev
                              : [...prev, { name: `Atleta ${prev.length + 1}`, pos: 'CM', age: 19 }]
                          )
                        }
                        className="h-7 text-[11px] font-bold"
                      >
                        + Jogador ({customClubPlayers.length}/27)
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid gap-2 md:grid-cols-2 max-h-[38vh] overflow-y-auto pr-1">
                  {customClubPlayers.map((pl, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border border-border bg-background/50 flex items-center gap-2"
                    >
                      <span className="text-[10px] font-bold text-muted-foreground w-5 text-center">{idx + 1}</span>
                      <Input
                        value={pl.name}
                        onChange={(e) => {
                          const val = e.target.value
                          setCustomClubPlayers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                          )
                        }}
                        className="h-8 text-xs flex-1"
                        placeholder="Nome do jogador"
                      />
                      <select
                        value={pl.pos}
                        onChange={(e) => {
                          const val = e.target.value
                          setCustomClubPlayers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, pos: val } : item))
                          )
                        }}
                        className="h-8 rounded-md border border-input bg-background px-1.5 text-[11px] font-bold"
                      >
                        <option value="GK">GOL</option>
                        <option value="CB">ZAG</option>
                        <option value="RB">LD</option>
                        <option value="LB">LE</option>
                        <option value="DM">VOL</option>
                        <option value="CM">MC</option>
                        <option value="AM">MEI</option>
                        <option value="RW">PD</option>
                        <option value="LW">PE</option>
                        <option value="ST">ATA</option>
                      </select>
                      <Input
                        type="number"
                        min={16}
                        max={38}
                        value={pl.age}
                        onChange={(e) => {
                          const val = Math.max(16, Math.min(38, Number(e.target.value) || 18))
                          setCustomClubPlayers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, age: val } : item))
                          )
                        }}
                        className="h-8 w-14 text-xs text-center"
                        title="Idade (16 a 38)"
                      />
                      {idx >= 18 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setCustomClubPlayers((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="h-7 w-7 p-0 text-xs text-muted-foreground hover:text-destructive"
                          title="Remover jogador"
                        >
                          ×
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 3: ESCOLHA DO CLUBE (mostrando já o técnico real!) */}
        {step === 3 && !isCustomClubMode && (
          <>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Etapa 3 — Escolha o Clube</CardTitle>
                  <CardDescription>
                    {selectedDivision?.name} • {divisionClubs.length} clubes
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar clube ou cidade..."
                    className="pl-9"
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2 max-h-[55vh] overflow-y-auto pr-1">
                {filteredClubs.map((club) => {
                  const active = selectedClubId === club.id
                  const objective = getBoardObjective(club.reputation, divisionAvgRep)
                  const realMgr = getRealManagerForClub(
                    club.name,
                    club.reputation,
                    selectedCountry?.code || 'BRA'
                  )
                  return (
                    <button
                      key={club.id}
                      type="button"
                      onClick={() => setSelectedClubId(club.id)}
                      className={`p-4 rounded-xl border text-left transition-all space-y-3 ${
                        active
                          ? 'border-primary bg-primary/10 ring-1 ring-primary'
                          : 'border-border bg-background/40 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest name={club.name} shortName={club.short_name} size={44} />
                          <div className="min-w-0">
                            <div className="font-bold truncate">{club.name}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {club.city || '—'}
                              {club.state_code ? `, ${club.state_code}` : ''}
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          Rep. {club.reputation}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50">
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                          Técnico atual:
                        </span>
                        <span className="font-bold text-foreground truncate">{realMgr.name}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-border/60">
                        <div>
                          <div className="text-muted-foreground flex items-center gap-1">
                            <Users className="h-3 w-3" /> Elenco
                          </div>
                          <div className="font-bold text-foreground">
                            {club.squadAvg} OVR ({club.squadCount})
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground flex items-center gap-1">
                            <Wallet className="h-3 w-3" /> Caixa
                          </div>
                          <div className="font-bold text-primary">
                            {formatCurrencyCompact(club.finance_balance)}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground flex items-center gap-1">
                            <Building2 className="h-3 w-3" /> Estádio
                          </div>
                          <div className="font-bold text-foreground">
                            {(club.stadium_capacity || 10000).toLocaleString('pt-BR')}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-muted-foreground">
                        Meta da diretoria:{' '}
                        <span className="text-foreground font-medium">{objective}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 4: TREINADOR (TÉCNICO REAL DO CLUBE vs TÉCNICO LIVRE REAL vs CRIAR MEU TÉCNICO) */}
        {step === 4 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 4 — Escolha seu Treinador no {selectedClub?.name}</CardTitle>
              <CardDescription>
                Jogue com o técnico real do clube, escolha uma lenda livre no mercado ou crie seu próprio treinador com foto.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 3 Opções de Modo */}
              <div className="grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setManagerMode('REAL_CLUB')}
                  className={`p-4 rounded-xl border text-left transition-all space-y-2 ${
                    managerMode === 'REAL_CLUB'
                      ? 'border-primary bg-primary/15 ring-1 ring-primary'
                      : 'border-border bg-background/40 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <UserCheck className="h-5 w-5 text-emerald-400" />
                    <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                      Técnico Real
                    </Badge>
                  </div>
                  <div className="font-bold text-sm">Técnico Atual do Clube</div>
                  <p className="text-xs text-muted-foreground">
                    Assuma como <strong className="text-foreground">{clubRealManager?.name}</strong> no comando do {selectedClub?.name}.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setManagerMode('REAL_FREE_AGENT')}
                  className={`p-4 rounded-xl border text-left transition-all space-y-2 ${
                    managerMode === 'REAL_FREE_AGENT'
                      ? 'border-primary bg-primary/15 ring-1 ring-primary'
                      : 'border-border bg-background/40 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Sparkles className="h-5 w-5 text-amber-400" />
                    <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-300">
                      Livres Reais
                    </Badge>
                  </div>
                  <div className="font-bold text-sm">Outro Técnico Real Livre</div>
                  <p className="text-xs text-muted-foreground">
                    Escolha Klopp, Zidane, Tite, Mourinho, Xavi e outras lendas reais sem clube.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setManagerMode('CUSTOM')}
                  className={`p-4 rounded-xl border text-left transition-all space-y-2 ${
                    managerMode === 'CUSTOM'
                      ? 'border-primary bg-primary/15 ring-1 ring-primary'
                      : 'border-border bg-background/40 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <UserPlus className="h-5 w-5 text-sky-400" />
                    <Badge variant="outline" className="text-[10px] border-sky-500/40 text-sky-300">
                      Personalizado
                    </Badge>
                  </div>
                  <div className="font-bold text-sm">Criar Meu Próprio Técnico</div>
                  <p className="text-xs text-muted-foreground">
                    Coloque seu nome, idade, foto própria e substitua o técnico atual do clube.
                  </p>
                </button>
              </div>

              {/* MODO 1: TÉCNICO REAL DO CLUBE */}
              {managerMode === 'REAL_CLUB' && clubRealManager && (
                <div className="p-5 rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-background/80 to-background flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <ClubCrest name={selectedClub?.name || ''} shortName={selectedClub?.short_name} size={60} />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                          {clubRealManager.isVerified ? 'Verificado Transfermarkt 2026' : 'Técnico do Clube'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{selectedClub?.name}</span>
                      </div>
                      <div className="text-2xl font-black tracking-tight mt-1">{clubRealManager.name}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-3">
                        <span>Nacionalidade: <strong className="text-foreground">{clubRealManager.country}</strong></span>
                        <span>Idade: <strong className="text-foreground">{clubRealManager.age} anos</strong></span>
                        <span>Reputação: <strong className="text-primary">{clubRealManager.rep}</strong></span>
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3 max-w-xs">
                    Você assumirá diretamente como <strong>{clubRealManager.name}</strong> — tudo já preenchido automaticamente!
                  </div>
                </div>
              )}

              {/* MODO 2: OUTRO TÉCNICO REAL LIVRE */}
              {managerMode === 'REAL_FREE_AGENT' && (
                <div className="space-y-3">
                  <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3">
                    Ao assumir o <strong>{selectedClub?.name}</strong> com outro técnico,{' '}
                    <strong>{clubRealManager?.name}</strong> passará a ser um <strong>Agente Livre</strong> disponível para outros clubes.
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {FREE_AGENT_LEGENDS.map((leg, idx) => {
                      const active = selectedLegendIdx === idx
                      return (
                        <button
                          key={leg.name}
                          type="button"
                          onClick={() => setSelectedLegendIdx(idx)}
                          className={`p-3.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'border-primary bg-primary/15 ring-1 ring-primary'
                              : 'border-border bg-background/40 hover:border-primary/40'
                          }`}
                        >
                          <div className="font-bold text-sm">{leg.name}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {leg.country} • {leg.age} anos
                          </div>
                          <Badge variant="outline" className="mt-2 text-[10px] text-primary border-primary/40">
                            Rep. {leg.rep}
                          </Badge>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* MODO 3: CRIAR MEU PRÓPRIO TÉCNICO (COM UPLOAD DE FOTO, SEM 3D) */}
              {managerMode === 'CUSTOM' && (
                <div className="space-y-5">
                  <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3">
                    Ao criar seu próprio técnico para o <strong>{selectedClub?.name}</strong>, o técnico atual{' '}
                    <strong>{clubRealManager?.name}</strong> deixará o cargo e entrará como{' '}
                    <strong>Agente Livre</strong> no mercado, podendo treinar outros clubes.
                  </div>

                  <div className="grid gap-6 lg:grid-cols-12 items-start">
                    {/* Cartão Licença Pro + Upload de Foto */}
                    <div className="lg:col-span-5 space-y-3">
                      <ManagerLicenseCard3D
                        imageSrc={customPhotoUrl || fallbackPortrait}
                        frameId={frameId}
                        archetype={activeArchetype}
                        managerName={customName || 'Seu Nome'}
                        nationality={selectedNationality?.name || 'Brasil'}
                        age={customAge}
                        reputation={selectedExperience.rep}
                        experienceLabel={selectedExperience.label}
                      />

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          className="gap-1.5 font-semibold"
                        >
                          {customPhotoUrl ? <Camera className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                          {customPhotoUrl ? 'Trocar Minha Foto' : 'Importar Minha Foto'}
                        </Button>
                        {customPhotoUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setCustomPhotoUrl(null)}
                            className="text-xs text-muted-foreground"
                          >
                            Remover foto
                          </Button>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-2 pt-1">
                        {LICENSE_FRAMES.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFrameId(f.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                              frameId === f.id
                                ? 'border-primary bg-primary/15 text-primary'
                                : 'border-border bg-background/40 text-muted-foreground'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dados do Treinador Personalizado */}
                    <div className="lg:col-span-7 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2">
                          <Label htmlFor="customName">Nome completo do treinador</Label>
                          <Input
                            id="customName"
                            placeholder="Ex: Telê Santana"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="customAge">Idade (20 a 80 anos)</Label>
                          <Input
                            id="customAge"
                            type="number"
                            min={20}
                            max={80}
                            value={customAge}
                            onChange={(e) => setCustomAge(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="nationality">Nacionalidade</Label>
                          <select
                            id="nationality"
                            value={nationalityCountryId}
                            onChange={(e) => setNationalityCountryId(e.target.value)}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          >
                            {countries.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Experiência e Reputação Inicial</Label>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {EXPERIENCE_OPTIONS.map((exp) => {
                            const active = experienceLevel === exp.value
                            return (
                              <button
                                key={exp.value}
                                type="button"
                                onClick={() => setExperienceLevel(exp.value)}
                                className={`p-3 rounded-xl border text-left transition-all ${
                                  active
                                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                                    : 'border-border bg-background/40 hover:border-primary/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-xs">{exp.label}</span>
                                  <Badge variant="outline" className="text-[10px]">
                                    Rep. {exp.rep}
                                  </Badge>
                                </div>
                                <p className="text-[11px] text-muted-foreground mt-1">{exp.desc}</p>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Filosofia & DNA de Comando (disponível para ambos os modos!) */}
              <div className="space-y-2 pt-4 border-t border-border/70">
                <Label>Filosofia & DNA de Comando</Label>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  {MANAGER_ARCHETYPES.map((arch, idx) => {
                    const active = archetypeId === idx
                    return (
                      <button
                        key={arch.id}
                        type="button"
                        onClick={() => setArchetypeId(idx)}
                        className={`p-3 rounded-xl border text-left transition-all space-y-1.5 ${
                          active
                            ? 'border-primary bg-primary/10 ring-1 ring-primary'
                            : 'border-border bg-background/40 hover:border-primary/40'
                        }`}
                      >
                        <div className="font-bold text-xs">{arch.label}</div>
                        <p className="text-[11px] text-muted-foreground leading-snug">{arch.desc}</p>
                        <div className="grid grid-cols-4 gap-1 pt-1 text-[10px] font-bold text-center">
                          <span className="bg-muted/50 rounded py-0.5">T:{arch.stats.tat}</span>
                          <span className="bg-muted/50 rounded py-0.5">G:{arch.stats.ges}</span>
                          <span className="bg-muted/50 rounded py-0.5">B:{arch.stats.bas}</span>
                          <span className="bg-muted/50 rounded py-0.5">N:{arch.stats.neg}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 5: CONFIGURAÇÕES */}
        {step === 5 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 5 — Configurações da Carreira</CardTitle>
              <CardDescription>
                Defina o nível de exigência e o comportamento do mercado de transferências.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-primary" /> Dificuldade geral
                </Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = difficulty === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDifficulty(opt.value)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/10 ring-1 ring-primary'
                            : 'border-border bg-background/40 hover:border-primary/40'
                        }`}
                      >
                        <div className="font-semibold text-sm">{opt.label}</div>
                        <p className="text-xs text-muted-foreground mt-1">{opt.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Modo do mercado de transferências</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {MARKET_OPTIONS.map((opt) => {
                    const active = marketMode === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setMarketMode(opt.value)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/10 ring-1 ring-primary'
                            : 'border-border bg-background/40 hover:border-primary/40'
                        }`}
                      >
                        <div className="font-semibold text-sm">{opt.label}</div>
                        <p className="text-xs text-muted-foreground mt-1">{opt.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Opção Contextual: Criar Você como Jogador (se Técnico Real) ou Joia Extra Opcional (se Treinador Próprio) */}
              <div className="pt-4 border-t border-border space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <Label className="text-base font-bold flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      {managerMode === 'CUSTOM'
                        ? 'Gostaria de criar um jogador extra para o seu elenco? (Opcional)'
                        : 'Quer criar você mesmo como jogador no elenco?'}
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {managerMode === 'CUSTOM'
                        ? `Você já está criando o seu próprio treinador. Se quiser, pode adicionar também uma joia personalizada (16–20 anos · 65 OVR · POT 99) no ${selectedClub?.name || 'clube'} para lapidar na carreira.`
                        : `Como você escolheu um técnico real, pode criar a si mesmo como uma joia de 16–20 anos (65 OVR · POT 99) no ${selectedClub?.name || 'clube'} para evoluir até a Bola de Ouro — e até comprá-lo se trocar de clube!`}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setCreateMyPlayer(false)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      !createMyPlayer
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-border bg-background/40 hover:border-primary/40'
                    }`}
                  >
                    <div className="font-semibold text-sm">
                      {managerMode === 'CUSTOM' ? 'Seguir Apenas como Treinador' : 'Somente Elenco Real'}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Comandar o elenco oficial do clube sem adicionar jogador criado.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMyPlayer(true)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      createMyPlayer
                        ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400'
                        : 'border-border bg-background/40 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="font-semibold text-sm text-amber-300">
                      {managerMode === 'CUSTOM'
                        ? 'Adicionar Joia Personalizada ⭐'
                        : 'Criar Meu Jogador (Eu no Elenco) ⭐'}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Joia de 16–20 anos começando em <strong>65 OVR</strong> com <strong>Potencial 99</strong> direto no {selectedClub?.name || 'clube escolhido'}!
                    </p>
                  </button>
                </div>

                {createMyPlayer && (
                  <div className="p-4 rounded-xl border border-amber-400/40 bg-amber-500/5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1 sm:col-span-2 lg:col-span-2">
                      <Label htmlFor="myPlayerName" className="text-xs">
                        {managerMode === 'CUSTOM' ? 'Nome completo da joia personalizada' : 'Seu nome completo como jogador'}
                      </Label>
                      <Input
                        id="myPlayerName"
                        placeholder={managerMode === 'CUSTOM' ? 'Ex: Lucas Silva' : 'Ex: Otávio Nepomuceno'}
                        value={myPlayerName}
                        onChange={(e) => setMyPlayerName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="myPlayerPos" className="text-xs">Posição</Label>
                      <select
                        id="myPlayerPos"
                        value={myPlayerPos}
                        onChange={(e) => setMyPlayerPos(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="GK">GOL — Goleiro</option>
                        <option value="CB">ZAG — Zagueiro</option>
                        <option value="RB">LD — Lateral-Direito</option>
                        <option value="LB">LE — Lateral-Esquerdo</option>
                        <option value="DM">VOL — Volante</option>
                        <option value="CM">MC — Meio-Campista</option>
                        <option value="AM">MEI — Meia Ofensivo</option>
                        <option value="RW">PD — Ponta-Direita</option>
                        <option value="LW">PE — Ponta-Esquerda</option>
                        <option value="ST">ATA — Centroavante</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="myPlayerAge" className="text-xs">Idade (16 a 20 anos)</Label>
                      <Input
                        id="myPlayerAge"
                        type="number"
                        min={16}
                        max={20}
                        value={myPlayerAge}
                        onChange={(e) => setMyPlayerAge(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Overall Inicial / Potencial</Label>
                      <div className="flex h-10 items-center justify-between rounded-md border border-amber-400/40 bg-amber-500/10 px-3 text-xs font-bold">
                        <span className="text-foreground">65 OVR</span>
                        <span className="text-amber-300">POT 99 ⭐</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="myPlayerFoot" className="text-xs">Pé dominante</Label>
                      <select
                        id="myPlayerFoot"
                        value={myPlayerFoot}
                        onChange={(e) => setMyPlayerFoot(e.target.value as 'RIGHT' | 'LEFT' | 'BOTH')}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="RIGHT">Destro</option>
                        <option value="LEFT">Canhoto</option>
                        <option value="BOTH">Ambidestro</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="myPlayerHeight" className="text-xs">Altura (cm)</Label>
                      <Input
                        id="myPlayerHeight"
                        type="number"
                        min={158}
                        max={208}
                        value={myPlayerHeight}
                        onChange={(e) => setMyPlayerHeight(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="myPlayerCountry" className="text-xs">Nacionalidade do jogador</Label>
                      <select
                        id="myPlayerCountry"
                        value={myPlayerCountryId}
                        onChange={(e) => setMyPlayerCountryId(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        {countries.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                      <Label htmlFor="myPlayerClub" className="text-xs">
                        Clube inicial do jogador (no seu elenco ou em qualquer outro clube gerido pela IA)
                      </Label>
                      <select
                        id="myPlayerClub"
                        value={myPlayerClubId}
                        onChange={(e) => setMyPlayerClubId(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">
                          ⭐ Meu clube atual ({selectedClub?.name || 'Clube selecionado'}) — Você comanda a evolução
                        </option>
                        {clubs
                          .filter((c) => c.id !== selectedClubId && c.default_competition_id)
                          .slice(0, 250)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} (IA desenvolve o atleta — você pode contratá-lo depois)
                            </option>
                          ))}
                      </select>
                      <p className="text-[11px] text-muted-foreground pt-0.5">
                        Enquanto estiver no seu elenco, você lapida a evolução dele. Se nascer em outro clube ou for vendido, a IA assume o desenvolvimento automaticamente como qualquer atleta real!
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 6: CONFIRMAÇÃO */}
        {step === 6 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 6 — Confirmação</CardTitle>
              <CardDescription>
                Revise sua carreira antes de gerar seu universo isolado com 756 clubes de 40 países e mais de 16.800 jogadores reais verificados.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {createMyPlayer && myPlayerName.trim().length >= 2 && (
                <div className="p-3.5 rounded-xl border border-amber-400/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-black text-amber-300 uppercase">⭐ Seu Jogador Criado no Elenco:</span>{' '}
                    <strong className="text-white">{myPlayerName.trim()}</strong> ({myPlayerPos} • {myPlayerAge} anos • OVR 65 • POT 99)
                  </div>
                  <Badge variant="outline" className="border-amber-400/50 text-amber-200">
                    Exclusivo desta Carreira
                  </Badge>
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 rounded-xl border border-border bg-background/40 space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    Treinador ({managerMode === 'CUSTOM' ? 'Personalizado' : 'Técnico Real'})
                  </div>
                  <div className="flex items-center gap-3">
                    <ManagerAvatar
                      avatarKey={avatarKey}
                      customPhotoUrl={managerMode === 'CUSTOM' ? customPhotoUrl : null}
                      size={56}
                    />
                    <div>
                      <div className="font-bold text-lg">{effectiveManagerName}</div>
                      <div className="text-xs text-muted-foreground">
                        {selectedNationality?.name} • {effectiveAge} anos • Rep. {selectedExperience.rep}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground pt-1">
                    DNA: <span className="text-foreground font-medium">{activeArchetype.label}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-border bg-background/40 space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    {isCustomClubMode ? '✨ Clube Próprio Fundado' : 'Clube escolhido'}
                  </div>
                  <div className="flex items-center gap-3">
                    <ClubCrest
                      name={isCustomClubMode ? customClubName : selectedClub?.name || ''}
                      shortName={isCustomClubMode ? customClubShort : selectedClub?.short_name}
                      customCrest={isCustomClubMode ? activeCustomCrest : undefined}
                      size={44}
                    />
                    <div>
                      <div className="font-bold text-lg">
                        {isCustomClubMode ? customClubName : selectedClub?.name}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <CountryFlag code={selectedCountry?.code} className="w-5 h-3.5" />
                        <span>
                          {selectedCountry?.name}
                          {isCustomClubMode && selectedCountry?.code === 'BRA' ? ` (${customClubState})` : ''} • {selectedDivision?.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1 text-xs">
                    <Badge variant="outline">
                      {isCustomClubMode
                        ? `${customClubPlayers.length} atletas · 60 OVR (POT Oculto)`
                        : `Força: ${selectedClub?.squadAvg} OVR`}
                    </Badge>
                    <Badge variant="outline">
                      Caixa: {formatCurrencyEUR(isCustomClubMode ? Number(customBudgetEur || 400000) : selectedClub?.finance_balance || 0)}
                    </Badge>
                    {isCustomClubMode && (
                      <Badge variant="outline">
                        🏟️ {customStadiumName} ({Number(customStadiumCap || 8000).toLocaleString('pt-BR')})
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              {!isCustomClubMode && managerMode !== 'REAL_CLUB' && clubRealManager && (
                <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
                  <strong>Mercado de Técnicos:</strong> {clubRealManager.name} (técnico real do {selectedClub?.name}) ficará livre no mercado e poderá assumir outros clubes.
                </div>
              )}

              <div className="p-4 rounded-xl border border-border bg-background/40 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Dificuldade: </span>
                  <span className="font-semibold">
                    {DIFFICULTY_OPTIONS.find((d) => d.value === difficulty)?.label}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Mercado: </span>
                  <span className="font-semibold">
                    {MARKET_OPTIONS.find((m) => m.value === marketMode)?.label}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Temporada inicial: </span>
                  <span className="font-semibold">2026</span>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-destructive/15 border border-destructive/30 text-destructive text-sm">
                  {errorMsg}
                </div>
              )}
            </CardContent>
          </>
        )}

        <CardFooter className="flex justify-between border-t border-border pt-5">
          {step === 1 ? (
            <Link href="/saves">
              <Button type="button" variant="ghost" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
            </Link>
          ) : (
            <Button type="button" variant="ghost" onClick={handleBack} disabled={isPending} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Anterior
            </Button>
          )}

          {step < 6 ? (
            <Button type="button" onClick={handleNext} disabled={!canAdvance()} className="gap-2 px-6">
              Próxima etapa
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" onClick={handleConfirm} disabled={isPending} size="lg" className="gap-2 px-8 font-bold">
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando universo...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Iniciar Carreira
                </>
              )}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
