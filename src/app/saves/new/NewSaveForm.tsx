'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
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
  Loader2,
  Search,
  Settings2,
  Shield,
  Shirt,
  Shuffle,
  Sliders,
  Sparkles,
  Trophy,
  Upload,
  User,
  Users,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { formatCurrencyCompact, formatCurrencyEUR } from '@/lib/formatters'
import { ClubCrest } from '@/components/domain/ClubCrest'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { ManagerAvatar, ManagerLicenseCard3D } from '@/components/domain/ManagerAvatar'
import { ManagerStage3D } from '@/components/domain/ManagerStage3D'
import {
  BODY_QUICK_PRESETS,
  BOTTOM_COLORS,
  CUSTOM_AVATAR_STORAGE_KEY,
  DEFAULT_MANAGER_3D_CONFIG,
  encodeManager3DConfig,
  encodeProAvatarKey,
  EYE_COLORS,
  generate2DAvatarFrom3D,
  getAgeVisualProfile,
  getBottomOptions,
  HAIR_COLORS,
  HAIR_STYLES,
  LICENSE_FRAMES,
  MANAGER_ARCHETYPES,
  SHOE_OPTIONS,
  SHOES_COLORS,
  SKIN_TONES,
  TOP_COLORS,
  TOP_OPTIONS,
  type LicenseFrame,
  type Manager3DConfig,
  type ManagerGender,
} from '@/lib/avatar/managerAvatar'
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
    exp: 'AMATEUR' | 'SEMI_PRO' | 'PROFESSIONAL' | 'INTERNATIONAL'
    diff: 'EASY' | 'NORMAL' | 'HARD' | 'LEGEND'
    market: 'REALISTIC' | 'ACCESSIBLE'
    countryCode?: string
    tier?: number
  }
> = {
  'serie-d': {
    title: 'Desafio: Milagre da Série D',
    desc: 'Reputação Amadora + Dificuldade Exigente. Escolha um clube da Série D e leve-o até a Libertadores!',
    exp: 'AMATEUR',
    diff: 'HARD',
    market: 'REALISTIC',
    countryCode: 'BRA',
    tier: 4,
  },
  'financial-crisis': {
    title: 'Desafio: Crise Financeira & Transfer Ban',
    desc: 'Dificuldade Lenda + Mercado Realista. Controle a folha salarial, negocie dívidas no Onze Capital Bank e evite punições.',
    exp: 'PROFESSIONAL',
    diff: 'LEGEND',
    market: 'REALISTIC',
  },
  'youth-project': {
    title: 'Desafio: Projeto Base Sub-21 (5★)',
    desc: 'Contrate comissão técnica 5★ e faça jovens talentos ultrapassarem o potencial máximo.',
    exp: 'SEMI_PRO',
    diff: 'NORMAL',
    market: 'REALISTIC',
  },
  'world-dominance': {
    title: 'Desafio: Rumo ao Super Mundial da FIFA',
    desc: 'Reputação Internacional. Conquiste Liga, Continental e o Super Mundial de Clubes da FIFA (€ 40M)!',
    exp: 'INTERNATIONAL',
    diff: 'HARD',
    market: 'REALISTIC',
  },
}

const STEPS = [
  { id: 1, title: 'Treinador', icon: User },
  { id: 2, title: 'País', icon: Globe2 },
  { id: 3, title: 'Divisão', icon: Trophy },
  { id: 4, title: 'Clube', icon: Shield },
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

const COUNTRY_EMOJI: Record<string, string> = {
  BRA: '🇧🇷',
  ESP: '🇪🇸',
  ENG: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
}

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

export function NewSaveForm({ countries, divisions, cups, clubs, initialChallenge }: Props) {
  const router = useRouter()
  const activeChallenge = initialChallenge ? CHALLENGE_PRESETS[initialChallenge] || null : null
  const [step, setStep] = useState(1)
  const [isPending, startTransition] = useTransition()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const playableCountries = useMemo(() => countries.filter((c) => c.is_playable), [countries])
  const defaultBrazil = playableCountries.find((c) => c.code === 'BRA')?.id || playableCountries[0]?.id || ''
  const presetCountryId = activeChallenge?.countryCode
    ? playableCountries.find((c) => c.code === activeChallenge.countryCode)?.id || ''
    : ''
  const presetDivisionId =
    presetCountryId && activeChallenge?.tier
      ? divisions.find((d) => d.country_id === presetCountryId && d.tier === activeChallenge.tier)?.id || ''
      : ''

  // Step 1: Trainer
  const [managerName, setManagerName] = useState('')
  const [nationalityCountryId, setNationalityCountryId] = useState(defaultBrazil)
  const [age, setAge] = useState('35')
  const [experienceLevel, setExperienceLevel] = useState<(typeof EXPERIENCE_OPTIONS)[number]['value']>(
    activeChallenge?.exp || 'SEMI_PRO'
  )
  const [avatarMode, setAvatarMode] = useState<'3d' | 'custom'>('3d')
  const [creatorTab, setCreatorTab] = useState<
    'body' | 'face' | 'eyes' | 'noseMouth' | 'jaw' | 'hair' | 'skin' | 'clothing' | 'shoes'
  >('body')
  const [manager3D, setManager3D] = useState<Manager3DConfig>(DEFAULT_MANAGER_3D_CONFIG)
  const [frameId, setFrameId] = useState<LicenseFrame['id']>('emerald')
  const [archetypeId, setArchetypeId] = useState<number>(0)
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const parsedAge = Math.max(20, Math.min(80, Number(age) || 35))
  const ageProfile = useMemo(() => getAgeVisualProfile(parsedAge), [parsedAge])
  const bottomOptions = useMemo(() => getBottomOptions(manager3D.gender), [manager3D.gender])

  const syncedManager3D: Manager3DConfig = useMemo(
    () => ({ ...manager3D, frame: frameId, archetype: archetypeId }),
    [manager3D, frameId, archetypeId]
  )

  const preview2DAvatar = useMemo(
    () => generate2DAvatarFrom3D(syncedManager3D, parsedAge),
    [syncedManager3D, parsedAge]
  )

  const activeArchetype = MANAGER_ARCHETYPES[archetypeId] || MANAGER_ARCHETYPES[0]

  const avatarKey =
    avatarMode === 'custom' && customPhotoUrl
      ? encodeProAvatarKey('custom', frameId)
      : encodeManager3DConfig(syncedManager3D)

  const handleGenderChange = (newGender: ManagerGender) => {
    if (newGender === manager3D.gender) return
    setManager3D((prev) => ({
      ...prev,
      gender: newGender,
      hairStyle: newGender === 'F' ? 5 : 0, // Longo Liso para feminino, Social Curto para masculino
      bottom: 0,
    }))
  }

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
        setAvatarMode('custom')
      }
      if (typeof reader.result === 'string') {
        img.src = reader.result
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  // Step 2-4: World selection
  const [selectedCountryId, setSelectedCountryId] = useState(presetCountryId)
  const [selectedDivisionId, setSelectedDivisionId] = useState(presetDivisionId)
  const [selectedClubId, setSelectedClubId] = useState('')
  const [clubSearch, setClubSearch] = useState('')

  // Step 5: Settings
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTY_OPTIONS)[number]['value']>(
    activeChallenge?.diff || 'NORMAL'
  )
  const [marketMode, setMarketMode] = useState<(typeof MARKET_OPTIONS)[number]['value']>(
    activeChallenge?.market || 'REALISTIC'
  )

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
  const selectedNationality = countries.find((c) => c.id === nationalityCountryId) || null
  const selectedExperience = EXPERIENCE_OPTIONS.find((e) => e.value === experienceLevel) || EXPERIENCE_OPTIONS[1]

  const canAdvance = () => {
    if (step === 1) {
      const parsedAge = Number(age)
      return managerName.trim().length >= 3 && !!nationalityCountryId && parsedAge >= 20 && parsedAge <= 80
    }
    if (step === 2) return !!selectedCountryId
    if (step === 3) return !!selectedDivisionId
    if (step === 4) return !!selectedClubId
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
    setClubSearch('')
  }

  const handleDivisionSelect = (divisionId: string) => {
    setSelectedDivisionId(divisionId)
    setSelectedClubId('')
    setClubSearch('')
  }

  const handleConfirm = () => {
    setErrorMsg(null)
    const fd = new FormData()
    fd.set('managerName', managerName.trim())
    fd.set('nationalityCountryId', nationalityCountryId)
    fd.set('age', age)
    fd.set('experienceLevel', experienceLevel)
    fd.set('avatarKey', avatarKey)
    fd.set('appearanceConfig', JSON.stringify({ ...syncedManager3D, age: parsedAge, mode: avatarMode }))
    fd.set('clubId', selectedClubId)
    fd.set('difficulty', difficulty)
    fd.set('marketMode', marketMode)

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
          err instanceof Error
            ? err.message
            : 'Erro ao criar carreira. Tente novamente.'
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
              Configure sua identidade e inicie seu universo futebolístico isolado.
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
          <div className="p-4 rounded-xl border border-amber-400/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-sm font-black text-amber-300">{activeChallenge.title}</div>
              <p className="text-xs text-muted-foreground mt-0.5">{activeChallenge.desc}</p>
            </div>
            <Badge variant="outline" className="border-amber-400/50 text-amber-300 shrink-0">
              Modo Desafio 10.0
            </Badge>
          </div>
        )}

        {/* Stepper */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon
            const active = step === s.id
            const done = step > s.id
            return (
              <button
                key={s.id}
                type="button"
                disabled={s.id > step}
                onClick={() => s.id < step && setStep(s.id)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-all text-xs font-medium ${
                  active
                    ? 'border-primary bg-primary/15 text-primary shadow-sm'
                    : done
                    ? 'border-primary/40 bg-card text-foreground hover:bg-accent cursor-pointer'
                    : 'border-border bg-card/40 text-muted-foreground opacity-60 cursor-not-allowed'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {s.id}. {s.title}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Wizard Card */}
      <Card className="border-border bg-card/70 backdrop-blur-md shadow-xl">
        {/* STEP 1: IDENTIDADE DO TREINADOR */}
        {step === 1 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 1 — Identidade do Treinador</CardTitle>
              <CardDescription>Defina quem vai comandar a área técnica na sua carreira.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Seletor Principal: Criar Manager 3D vs Importar Minha Foto */}
              <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-muted/40 border border-border/70">
                <button
                  type="button"
                  onClick={() => setAvatarMode('3d')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                    avatarMode === '3d'
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Criar Meu Manager 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarMode('custom')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                    avatarMode === 'custom'
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Camera className="h-4 w-4" />
                  <span>Importar Minha Foto</span>
                </button>
              </div>

              {/* MODO 1: CRIADOR 3D DE CORPO COMPLETO */}
              {avatarMode === '3d' && (
                <div className="grid gap-6 lg:grid-cols-12 p-4 sm:p-5 rounded-2xl border border-border bg-background/40">
                  {/* Palco 3D de Corpo Completo (girável 360°) */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                    <ManagerStage3D
                      config={syncedManager3D}
                      age={parsedAge}
                      managerName={managerName}
                      nationality={selectedNationality?.name}
                    />
                  </div>

                  {/* Painel Interativo de Criação (100% alinhado ao gênero escolhido) */}
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                    {/* 1. Identidade (somente 2 modelos-base: Masculino ou Feminino) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                          1. Identidade — Modelo-Base 3D
                        </Label>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={manager3D.gender === 'M' ? 'default' : 'outline'}
                            onClick={() => handleGenderChange('M')}
                            className="h-8 px-4 text-xs font-bold"
                          >
                            Masculino
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={manager3D.gender === 'F' ? 'default' : 'outline'}
                            onClick={() => handleGenderChange('F')}
                            className="h-8 px-4 text-xs font-bold"
                          >
                            Feminino
                          </Button>
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setManager3D({
                            ...DEFAULT_MANAGER_3D_CONFIG,
                            gender: manager3D.gender,
                            hairStyle: manager3D.gender === 'F' ? 5 : 0,
                          })
                        }
                        className="h-8 text-[11px] text-muted-foreground hover:text-foreground mt-auto"
                      >
                        Resetar Modelo-Base
                      </Button>
                    </div>

                    {/* Idade (20 a 80 anos — envelhece o mesmo modelo-base) */}
                    <div className="p-3 rounded-xl border border-border/70 bg-card/50 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          Idade &amp; Envelhecimento Progressivo:{' '}
                          <span className="text-primary font-black">{parsedAge} anos</span>
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {ageProfile.stageLabel}
                        </Badge>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        value={parsedAge}
                        onChange={(e) => setAge(e.target.value)}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-muted-foreground">
                        <span>20 anos (Jovem)</span>
                        <span>45 anos (Meia-idade)</span>
                        <span>70–80 anos (Idoso Avançado)</span>
                      </div>
                    </div>

                    {/* Categorias 2 a 10 de Personalização Individual */}
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {[
                        { id: 'body' as const, label: '2. Corpo' },
                        { id: 'face' as const, label: '3. Rosto' },
                        { id: 'eyes' as const, label: '4. Olhos' },
                        { id: 'noseMouth' as const, label: '5. Nariz/Boca' },
                        { id: 'jaw' as const, label: '6. Mandíbula' },
                        { id: 'hair' as const, label: '7. Cabelo' },
                        { id: 'skin' as const, label: '8. Pele' },
                        { id: 'clothing' as const, label: '9. Vestimenta' },
                        { id: 'shoes' as const, label: '10. Calçados' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCreatorTab(tab.id)}
                          className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-bold transition-all truncate ${
                            creatorTab === tab.id
                              ? 'border-primary bg-primary/15 text-primary shadow-sm'
                              : 'border-border bg-card/40 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* 2. CORPO */}
                    {creatorTab === 'body' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {BODY_QUICK_PRESETS.map((bp) => (
                            <Button
                              key={bp.label}
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setManager3D((p) => ({ ...p, weight: bp.weight, muscle: bp.muscle }))
                              }
                              className="h-7 text-[11px]"
                            >
                              {bp.label}
                            </Button>
                          ))}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 p-3 rounded-xl border border-border/60 bg-card/40">
                          {[
                            { label: 'Altura', key: 'height' as const },
                            { label: 'Peso Visual / Abdômen', key: 'weight' as const },
                            { label: 'Massa Muscular / Ombros', key: 'muscle' as const },
                            { label: 'Proporção Corporal', key: 'proportions' as const },
                          ].map((s) => (
                            <div key={s.key} className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">{s.label}</span>
                                <span className="font-bold">{manager3D[s.key]}</span>
                              </div>
                              <input
                                type="range"
                                min={-100}
                                max={100}
                                value={manager3D[s.key]}
                                onChange={(e) =>
                                  setManager3D((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                                }
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3. ROSTO (Testa & Orelhas) */}
                    {creatorTab === 'face' && (
                      <div className="grid gap-3 sm:grid-cols-2 p-3.5 rounded-xl border border-border/60 bg-card/40">
                        {[
                          { label: 'Altura / Formato da Testa', key: 'forehead' as const },
                          { label: 'Tamanho das Orelhas', key: 'earSize' as const },
                        ].map((s) => (
                          <div key={s.key} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-muted-foreground">{s.label}</span>
                              <span className="font-bold">{manager3D[s.key]}</span>
                            </div>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              value={manager3D[s.key]}
                              onChange={(e) =>
                                setManager3D((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                              }
                              className="w-full accent-emerald-500 cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 4. OLHOS E SOBRANCELHAS */}
                    {creatorTab === 'eyes' && (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-3 p-3 rounded-xl border border-border/60 bg-card/40">
                          {[
                            { label: 'Tamanho dos Olhos', key: 'eyeSize' as const },
                            { label: 'Distância', key: 'eyeSpacing' as const },
                            { label: 'Inclinação', key: 'eyeTilt' as const },
                          ].map((s) => (
                            <div key={s.key} className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">{s.label}</span>
                                <span className="font-bold">{manager3D[s.key]}</span>
                              </div>
                              <input
                                type="range"
                                min={-100}
                                max={100}
                                value={manager3D[s.key]}
                                onChange={(e) =>
                                  setManager3D((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                                }
                                className="w-full accent-emerald-500 cursor-pointer"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              Cor da Íris (Independente)
                            </Label>
                            <div className="flex flex-wrap gap-2">
                              {EYE_COLORS.map((ec, idx) => (
                                <button
                                  key={ec.label}
                                  type="button"
                                  title={ec.label}
                                  onClick={() => setManager3D((p) => ({ ...p, eyeColor: idx }))}
                                  style={{ backgroundColor: `#${ec.hex}` }}
                                  className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                                    manager3D.eyeColor === idx
                                      ? 'border-emerald-400 scale-110 ring-2 ring-emerald-400/40'
                                      : 'border-white/25'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              Cor das Sobrancelhas
                            </Label>
                            <div className="flex flex-wrap gap-1.5">
                              {HAIR_COLORS.map((hc, idx) => (
                                <button
                                  key={hc.label}
                                  type="button"
                                  title={hc.label}
                                  onClick={() => setManager3D((p) => ({ ...p, eyebrowColor: idx }))}
                                  style={{ backgroundColor: `#${hc.hex}` }}
                                  className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                                    manager3D.eyebrowColor === idx
                                      ? 'border-emerald-400 scale-110 ring-2 ring-emerald-400/40'
                                      : 'border-white/25'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 5. NARIZ E BOCA */}
                    {creatorTab === 'noseMouth' && (
                      <div className="grid gap-3 sm:grid-cols-2 p-3.5 rounded-xl border border-border/60 bg-card/40">
                        {[
                          { label: 'Largura do Nariz', key: 'noseWidth' as const },
                          { label: 'Comprimento do Nariz', key: 'noseLength' as const },
                          { label: 'Altura / Projeção do Nariz', key: 'noseHeight' as const },
                          { label: 'Largura da Boca', key: 'mouthWidth' as const },
                          { label: 'Espessura dos Lábios', key: 'lipThickness' as const },
                        ].map((s) => (
                          <div key={s.key} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-muted-foreground">{s.label}</span>
                              <span className="font-bold">{manager3D[s.key]}</span>
                            </div>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              value={manager3D[s.key]}
                              onChange={(e) =>
                                setManager3D((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                              }
                              className="w-full accent-emerald-500 cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 6. MANDÍBULA E BOCHECHAS */}
                    {creatorTab === 'jaw' && (
                      <div className="grid gap-3 sm:grid-cols-3 p-3.5 rounded-xl border border-border/60 bg-card/40">
                        {[
                          { label: 'Largura da Mandíbula', key: 'jawWidth' as const },
                          { label: 'Formato / Projeção do Queixo', key: 'chinSize' as const },
                          { label: 'Maçãs do Rosto / Bochechas', key: 'cheekbones' as const },
                        ].map((s) => (
                          <div key={s.key} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="text-muted-foreground">{s.label}</span>
                              <span className="font-bold">{manager3D[s.key]}</span>
                            </div>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              value={manager3D[s.key]}
                              onChange={(e) =>
                                setManager3D((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                              }
                              className="w-full accent-emerald-500 cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 7. CABELO (Penteado Independente + Cor Independente + Grisalho) */}
                    {creatorTab === 'hair' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-1.5">
                          {HAIR_STYLES.map((h, idx) => (
                            <Button
                              key={h.label}
                              type="button"
                              size="sm"
                              variant={manager3D.hairStyle === idx ? 'default' : 'outline'}
                              onClick={() => setManager3D((p) => ({ ...p, hairStyle: idx }))}
                              className="h-8 text-[11px]"
                            >
                              {h.label}
                            </Button>
                          ))}
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Cor do Cabelo (Independente do Penteado)
                          </Label>
                          <div className="flex flex-wrap gap-2">
                            {HAIR_COLORS.map((hc, idx) => (
                              <button
                                key={hc.label}
                                type="button"
                                title={hc.label}
                                onClick={() => setManager3D((p) => ({ ...p, hairColor: idx }))}
                                style={{ backgroundColor: `#${hc.hex}` }}
                                className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                                  manager3D.hairColor === idx
                                    ? 'border-emerald-400 scale-110 ring-2 ring-emerald-400/40'
                                    : 'border-white/25'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl border border-border/60 bg-card/40 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-muted-foreground">Fios Grisalhos</span>
                            <span className="font-bold text-primary">
                              {manager3D.grayOverride < 0
                                ? `Auto pela idade (${Math.round(ageProfile.grayBlend * 100)}%)`
                                : `${manager3D.grayOverride}%`}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-1}
                            max={100}
                            value={manager3D.grayOverride}
                            onChange={(e) =>
                              setManager3D((p) => ({ ...p, grayOverride: Number(e.target.value) }))
                            }
                            className="w-full accent-emerald-500 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}

                    {/* 8. PELE E DETALHES */}
                    {creatorTab === 'skin' && (
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Tonalidade da Pele (Independente de Cabelo e Roupas)
                          </Label>
                          <div className="flex flex-wrap gap-2.5">
                            {SKIN_TONES.map((tone, idx) => (
                              <button
                                key={tone.label}
                                type="button"
                                title={tone.label}
                                onClick={() => setManager3D((p) => ({ ...p, skin: idx }))}
                                style={{ backgroundColor: `#${tone.hex}` }}
                                className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                                  manager3D.skin === idx
                                    ? 'border-emerald-400 scale-110 ring-2 ring-emerald-400/40'
                                    : 'border-white/25'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-border/60">
                          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Acabamento Metálico do Estúdio &amp; Licença Pro
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {LICENSE_FRAMES.map((frame) => {
                              const active = frameId === frame.id
                              return (
                                <button
                                  key={frame.id}
                                  type="button"
                                  onClick={() => setFrameId(frame.id)}
                                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all text-xs font-semibold ${
                                    active
                                      ? 'border-primary bg-primary/15 text-foreground ring-1 ring-primary'
                                      : 'border-border bg-card/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/20"
                                    style={{ backgroundColor: frame.swatch }}
                                  />
                                  <span className="truncate text-[11px]">{frame.label}</span>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 9. VESTIMENTAS */}
                    {creatorTab === 'clothing' && (
                      <div className="space-y-3">
                        <div className="space-y-2 p-3 rounded-xl border border-border/60 bg-card/40">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="text-[11px] font-bold">Parte Superior</Label>
                            <div className="flex items-center gap-1.5">
                              {TOP_COLORS.map((tc, idx) => (
                                <button
                                  key={tc.label}
                                  type="button"
                                  title={tc.label}
                                  onClick={() => setManager3D((p) => ({ ...p, topColor: idx }))}
                                  style={{ backgroundColor: `#${tc.hex}` }}
                                  className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                                    manager3D.topColor === idx ? 'border-emerald-400 scale-110' : 'border-white/25'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {TOP_OPTIONS.map((t, idx) => (
                              <Button
                                key={t.label}
                                type="button"
                                size="sm"
                                variant={manager3D.top === idx ? 'default' : 'outline'}
                                onClick={() => setManager3D((p) => ({ ...p, top: idx }))}
                                className="h-8 text-[11px]"
                              >
                                {t.label}
                              </Button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2 p-3 rounded-xl border border-border/60 bg-card/40">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="text-[11px] font-bold">Parte Inferior</Label>
                            <div className="flex items-center gap-1.5">
                              {BOTTOM_COLORS.map((bc, idx) => (
                                <button
                                  key={bc.label}
                                  type="button"
                                  title={bc.label}
                                  onClick={() => setManager3D((p) => ({ ...p, bottomColor: idx }))}
                                  style={{ backgroundColor: `#${bc.hex}` }}
                                  className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                                    manager3D.bottomColor === idx ? 'border-emerald-400 scale-110' : 'border-white/25'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {bottomOptions.map((b, idx) => (
                              <Button
                                key={b.label}
                                type="button"
                                size="sm"
                                variant={manager3D.bottom === idx ? 'default' : 'outline'}
                                onClick={() => setManager3D((p) => ({ ...p, bottom: idx }))}
                                className="h-8 text-[11px]"
                              >
                                {b.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 10. CALÇADOS */}
                    {creatorTab === 'shoes' && (
                      <div className="space-y-3">
                        <div className="space-y-2.5 p-3 rounded-xl border border-border/60 bg-card/40">
                          <div className="flex items-center justify-between gap-2">
                            <Label className="text-[11px] font-bold">Modelo &amp; Cor do Calçado</Label>
                            <div className="flex items-center gap-1.5">
                              {SHOES_COLORS.map((sc, idx) => (
                                <button
                                  key={sc.label}
                                  type="button"
                                  title={sc.label}
                                  onClick={() => setManager3D((p) => ({ ...p, shoesColor: idx }))}
                                  style={{ backgroundColor: `#${sc.hex}` }}
                                  className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-110 ${
                                    manager3D.shoesColor === idx ? 'border-emerald-400 scale-110' : 'border-white/25'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {SHOE_OPTIONS.map((sh, idx) => (
                              <Button
                                key={sh.label}
                                type="button"
                                size="sm"
                                variant={manager3D.shoes === idx ? 'default' : 'outline'}
                                onClick={() => setManager3D((p) => ({ ...p, shoes: idx }))}
                                className="h-9 text-xs font-bold"
                              >
                                {sh.label}
                              </Button>
                            ))}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-border/60 bg-card/40 flex items-center gap-3">
                          <img
                            src={preview2DAvatar}
                            alt="Ícone 2D no jogo"
                            className="w-12 h-12 rounded-xl ring-2 ring-primary/50 shrink-0"
                          />
                          <div className="text-xs text-muted-foreground">
                            <span className="font-bold text-foreground block">Retrato 2D Sincronizado</span>
                            Exibido no topo do jogo durante toda a carreira.
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MODO 2: IMPORTAR MINHA FOTO (SEM CORPO COMPLETO 3D) */}
              {avatarMode === 'custom' && (
                <div className="grid gap-6 lg:grid-cols-12 p-4 sm:p-5 rounded-2xl border border-border bg-background/40">
                  <div className="lg:col-span-5 flex flex-col justify-center">
                    <ManagerLicenseCard3D
                      imageSrc={customPhotoUrl || preview2DAvatar}
                      frameId={frameId}
                      archetype={activeArchetype}
                      managerName={managerName}
                      nationality={selectedNationality?.name}
                      age={age}
                      reputation={selectedExperience.rep}
                      experienceLabel={selectedExperience.label}
                    />
                  </div>

                  <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                    <div className="flex flex-col items-center justify-center text-center gap-3 p-6 rounded-xl border-2 border-dashed border-border bg-card/40 flex-1">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <div className="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center">
                        <Upload className="h-7 w-7" />
                      </div>
                      <div>
                        <div className="font-bold text-base">
                          {customPhotoUrl ? 'Foto importada na sua Licença Pro!' : 'Importe sua própria foto'}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                          Recorte automático em alta definição. Sua foto substitui o modelo 3D e aparece no Cartão Oficial, no topo do jogo e na lista de carreiras.
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="gap-2 font-bold"
                      >
                        <Upload className="h-4 w-4" />
                        {customPhotoUrl ? 'Trocar Minha Foto' : 'Selecionar Foto do Dispositivo'}
                      </Button>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                        Acabamento da Licença Pro
                      </Label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {LICENSE_FRAMES.map((frame) => {
                          const active = frameId === frame.id
                          return (
                            <button
                              key={frame.id}
                              type="button"
                              onClick={() => setFrameId(frame.id)}
                              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all text-xs font-semibold ${
                                active
                                  ? 'border-primary bg-primary/15 text-foreground ring-1 ring-primary'
                                  : 'border-border bg-card/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white/20"
                                style={{ backgroundColor: frame.swatch }}
                              />
                              <span className="truncate text-[11px]">{frame.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Filosofia & DNA do Treinador */}
              <div className="space-y-2">
                <Label>Filosofia &amp; DNA de Comando</Label>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {MANAGER_ARCHETYPES.map((arch) => {
                    const active = archetypeId === arch.id
                    return (
                      <button
                        key={arch.id}
                        type="button"
                        onClick={() => setArchetypeId(arch.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                          active
                            ? 'border-primary bg-primary/10 ring-1 ring-primary'
                            : 'border-border bg-background/40 hover:border-primary/40'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-xs">{arch.label}</div>
                          <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{arch.desc}</p>
                        </div>
                        <div className="grid grid-cols-4 gap-1 pt-2 border-t border-border/50 text-[9px] text-center">
                          <div>
                            <div className="text-muted-foreground">TAT</div>
                            <div className="font-black text-foreground">{arch.stats.tat}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">GES</div>
                            <div className="font-black text-foreground">{arch.stats.ges}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">BAS</div>
                            <div className="font-black text-foreground">{arch.stats.bas}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">NEG</div>
                            <div className="font-black text-foreground">{arch.stats.neg}</div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="managerName">Nome completo</Label>
                  <Input
                    id="managerName"
                    placeholder="Ex: Telê Santana"
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    minLength={3}
                    maxLength={60}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="age">Idade</Label>
                  <Input
                    id="age"
                    type="number"
                    min={20}
                    max={80}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nationality">Nacionalidade</Label>
                <select
                  id="nationality"
                  value={nationalityCountryId}
                  onChange={(e) => setNationalityCountryId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label>Experiência anterior (define reputação inicial)</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {EXPERIENCE_OPTIONS.map((exp) => {
                    const active = experienceLevel === exp.value
                    return (
                      <button
                        key={exp.value}
                        type="button"
                        onClick={() => setExperienceLevel(exp.value)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/10 ring-1 ring-primary'
                            : 'border-border bg-background/40 hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm">{exp.label}</span>
                          <Badge variant={active ? 'default' : 'secondary'}>Rep. {exp.rep}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5">{exp.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </>
        )}

        {/* STEP 2: ESCOLHA DO PAÍS */}
        {step === 2 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 2 — Escolha o País</CardTitle>
              <CardDescription>Selecione o país onde deseja iniciar sua trajetória.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              {playableCountries.map((country) => {
                const active = selectedCountryId === country.id
                const cDivs = divisions.filter((d) => d.country_id === country.id)
                const cClubs = clubs.filter((c) => c.country_id === country.id).length
                const cCups = cups.filter((c) => c.country_id === country.id)
                return (
                  <button
                    key={country.id}
                    type="button"
                    onClick={() => handleCountrySelect(country.id)}
                    className={`p-5 rounded-xl border text-left transition-all flex flex-col justify-between gap-4 ${
                      active
                        ? 'border-primary bg-primary/10 ring-1 ring-primary shadow-lg shadow-primary/10'
                        : 'border-border bg-background/40 hover:border-primary/50 hover:-translate-y-0.5'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <CountryFlag code={country.code} className="w-14 h-9" />
                        <Badge variant="outline">Rep. {country.reputation}</Badge>
                      </div>
                      <h3 className="text-xl font-bold">{country.name}</h3>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {country.calendar_type === 'EUROPEAN_SPLIT'
                          ? 'Temporada Ago–Mai'
                          : 'Temporada Jan–Dez'}
                      </p>
                    </div>
                    <div className="space-y-1.5 pt-3 border-t border-border/60 text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Divisões jogáveis</span>
                        <span className="font-semibold text-foreground">{cDivs.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Clubes disponíveis</span>
                        <span className="font-semibold text-foreground">{cClubs}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Copas nacionais</span>
                        <span className="font-semibold text-foreground">{cCups.length}</span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </CardContent>
          </>
        )}

        {/* STEP 3: ESCOLHA DA DIVISÃO */}
        {step === 3 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 3 — Escolha a Divisão ({selectedCountry?.name})</CardTitle>
              <CardDescription>
                Comece na elite ou construa sua lenda desde as divisões de acesso.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {countryDivisions.map((div) => {
                const active = selectedDivisionId === div.id
                return (
                  <button
                    key={div.id}
                    type="button"
                    disabled={div.clubCount === 0}
                    onClick={() => handleDivisionSelect(div.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      active
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : div.clubCount === 0
                        ? 'border-border opacity-50 cursor-not-allowed'
                        : 'border-border bg-background/40 hover:border-primary/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary">Nível {div.tier}</Badge>
                        <span className="font-bold text-base">{div.name}</span>
                        {div.rule && (
                          <Badge variant="outline" className="text-[10px]">
                            {div.rule.is_official_rule ? 'Regulamento oficial' : 'Modelo simulação'}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {getFormatLabel(div.rule?.format_type)} • {div.clubCount} clubes disponíveis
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

        {/* STEP 4: ESCOLHA DO CLUBE */}
        {step === 4 && (
          <>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Etapa 4 — Escolha o Clube</CardTitle>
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

                      <div className="grid grid-cols-3 gap-2 text-[11px] pt-2 border-t border-border/60">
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
            </CardContent>
          </>
        )}

        {/* STEP 6: CONFIRMAÇÃO */}
        {step === 6 && (
          <>
            <CardHeader>
              <CardTitle>Etapa 6 — Confirmação</CardTitle>
              <CardDescription>
                Revise sua carreira antes de gerar seu universo isolado com 404 clubes de 16 países e mais de 10.000 jogadores reais verificados.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 rounded-xl border border-border bg-background/40 space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    Treinador
                  </div>
                  <div className="flex items-center gap-3">
                    <ManagerAvatar avatarKey={avatarKey} customPhotoUrl={customPhotoUrl} size={56} />
                    <div>
                      <div className="font-bold text-lg">{managerName}</div>
                      <div className="text-xs text-muted-foreground">
                        {selectedNationality?.name} • {age} anos • Rep. {selectedExperience.rep}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground pt-1">
                    Experiência: <span className="text-foreground font-medium">{selectedExperience.label}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-border bg-background/40 space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    Clube escolhido
                  </div>
                  <div className="font-bold text-lg">{selectedClub?.name}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <CountryFlag code={selectedCountry?.code} className="w-5 h-3.5" />
                    <span>{selectedCountry?.name} • {selectedDivision?.name}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1 text-xs">
                    <Badge variant="outline">Força: {selectedClub?.squadAvg} OVR</Badge>
                    <Badge variant="outline">
                      Caixa: {formatCurrencyEUR(selectedClub?.finance_balance || 0)}
                    </Badge>
                  </div>
                </div>
              </div>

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
