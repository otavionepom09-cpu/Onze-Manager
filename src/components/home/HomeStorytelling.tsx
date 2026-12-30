'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Activity,
  AlertTriangle,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Crown,
  Globe2,
  Handshake,
  Landmark,
  SearchCheck,
  Shield,
  Smartphone,
  Star,
  Trophy,
  UserCheck,
} from 'lucide-react'
import { TacticalPitch3DCanvas } from './TacticalPitch3DCanvas'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { ClubCrest } from '@/components/domain/ClubCrest'

type FormationKey = '4-3-3' | '4-4-2' | '3-5-2'

const FORMATION_COORDS: Record<FormationKey, { x: number; y: number }[]> = {
  '4-3-3': [
    { x: 50, y: 89 }, // GOL
    { x: 15, y: 71 }, // LE
    { x: 38, y: 74 }, // ZAG
    { x: 62, y: 74 }, // ZAG
    { x: 85, y: 71 }, // LD
    { x: 50, y: 55 }, // VOL
    { x: 28, y: 45 }, // MC
    { x: 72, y: 45 }, // MEI
    { x: 18, y: 24 }, // PE
    { x: 50, y: 15 }, // ATA
    { x: 82, y: 24 }, // PD
  ],
  '4-4-2': [
    { x: 50, y: 89 },
    { x: 14, y: 72 },
    { x: 38, y: 75 },
    { x: 62, y: 75 },
    { x: 86, y: 72 },
    { x: 38, y: 53 },
    { x: 16, y: 46 },
    { x: 62, y: 53 },
    { x: 84, y: 46 },
    { x: 37, y: 20 },
    { x: 63, y: 20 },
  ],
  '3-5-2': [
    { x: 50, y: 89 },
    { x: 24, y: 74 },
    { x: 50, y: 77 },
    { x: 76, y: 74 },
    { x: 88, y: 52 },
    { x: 50, y: 56 },
    { x: 32, y: 46 },
    { x: 68, y: 46 },
    { x: 12, y: 52 },
    { x: 37, y: 19 },
    { x: 63, y: 19 },
  ],
}

interface StartingPlayer {
  pos: string
  name: string
  ovr: number
}

interface ShowcaseClub {
  key: string
  name: string
  countryCode: string
  league: string
  currency: string
  budget: string
  coach: string
  xi: StartingPlayer[]
}

const SHOWCASE_CLUBS: ShowcaseClub[] = [
  {
    key: 'corinthians',
    name: 'Corinthians',
    countryCode: 'BRA',
    league: 'Brasileirão Série A • Brasil',
    currency: 'R$',
    budget: 'R$ 270 mi',
    coach: 'Técnico Real ou Seu Manager',
    xi: [
      { pos: 'GOL', name: 'Hugo Souza', ovr: 76 },
      { pos: 'LE', name: 'Angileri', ovr: 74 },
      { pos: 'ZAG', name: 'Gustavo Henrique', ovr: 75 },
      { pos: 'ZAG', name: 'André Ramalho', ovr: 75 },
      { pos: 'LD', name: 'Matheuzinho', ovr: 75 },
      { pos: 'VOL', name: 'José Martínez', ovr: 75 },
      { pos: 'MC', name: 'Breno Bidon', ovr: 78 },
      { pos: 'MEI', name: 'Rodrigo Garro', ovr: 78 },
      { pos: 'PE', name: 'Talles Magno', ovr: 75 },
      { pos: 'ATA', name: 'Memphis Depay', ovr: 80 },
      { pos: 'PD', name: 'Yuri Alberto', ovr: 79 },
    ],
  },
  {
    key: 'realmadrid',
    name: 'Real Madrid',
    countryCode: 'ESP',
    league: 'LaLiga • Espanha',
    currency: '€',
    budget: '€ 700 mi',
    coach: 'Técnico Real ou Seu Manager',
    xi: [
      { pos: 'GOL', name: 'Courtois', ovr: 89 },
      { pos: 'LE', name: 'Mendy', ovr: 83 },
      { pos: 'ZAG', name: 'Rüdiger', ovr: 88 },
      { pos: 'ZAG', name: 'Éder Militão', ovr: 86 },
      { pos: 'LD', name: 'Alexander-Arnold', ovr: 87 },
      { pos: 'VOL', name: 'Tchouaméni', ovr: 86 },
      { pos: 'MC', name: 'Valverde', ovr: 90 },
      { pos: 'MEI', name: 'Bellingham', ovr: 92 },
      { pos: 'PE', name: 'Vinícius Jr', ovr: 92 },
      { pos: 'ATA', name: 'Mbappé', ovr: 92 },
      { pos: 'PD', name: 'Rodrygo', ovr: 87 },
    ],
  },
  {
    key: 'arsenal',
    name: 'Arsenal',
    countryCode: 'ENG',
    league: 'Premier League • Inglaterra',
    currency: '£',
    budget: '£ 380 mi',
    coach: 'Técnico Real ou Seu Manager',
    xi: [
      { pos: 'GOL', name: 'David Raya', ovr: 86 },
      { pos: 'LE', name: 'Calafiori', ovr: 83 },
      { pos: 'ZAG', name: 'Gabriel M.', ovr: 89 },
      { pos: 'ZAG', name: 'Saliba', ovr: 89 },
      { pos: 'LD', name: 'Timber', ovr: 84 },
      { pos: 'VOL', name: 'Declan Rice', ovr: 88 },
      { pos: 'MC', name: 'Merino', ovr: 84 },
      { pos: 'MEI', name: 'Ødegaard', ovr: 89 },
      { pos: 'PE', name: 'Martinelli', ovr: 84 },
      { pos: 'ATA', name: 'Havertz', ovr: 85 },
      { pos: 'PD', name: 'Bukayo Saka', ovr: 92 },
    ],
  },
  {
    key: 'bayern',
    name: 'Bayern Munich',
    countryCode: 'GER',
    league: 'Bundesliga • Alemanha',
    currency: '€',
    budget: '€ 680 mi',
    coach: 'Técnico Real ou Seu Manager',
    xi: [
      { pos: 'GOL', name: 'Neuer', ovr: 85 },
      { pos: 'LE', name: 'Davies', ovr: 86 },
      { pos: 'ZAG', name: 'Kim Min-jae', ovr: 86 },
      { pos: 'ZAG', name: 'Upamecano', ovr: 85 },
      { pos: 'LD', name: 'Laimer', ovr: 83 },
      { pos: 'VOL', name: 'Kimmich', ovr: 88 },
      { pos: 'MC', name: 'Pavlović', ovr: 84 },
      { pos: 'MEI', name: 'Musiala', ovr: 89 },
      { pos: 'PE', name: 'Luis Díaz', ovr: 86 },
      { pos: 'ATA', name: 'Harry Kane', ovr: 90 },
      { pos: 'PD', name: 'Olise', ovr: 87 },
    ],
  },
  {
    key: 'river',
    name: 'River Plate',
    countryCode: 'ARG',
    league: 'Liga Profesional • Argentina',
    currency: '€',
    budget: '€ 75 mi',
    coach: 'Técnico Real ou Seu Manager',
    xi: [
      { pos: 'GOL', name: 'Armani', ovr: 76 },
      { pos: 'LE', name: 'Acuña', ovr: 78 },
      { pos: 'ZAG', name: 'Paulo Díaz', ovr: 78 },
      { pos: 'ZAG', name: 'Pezzella', ovr: 77 },
      { pos: 'LD', name: 'Montiel', ovr: 78 },
      { pos: 'VOL', name: 'Enzo Pérez', ovr: 75 },
      { pos: 'MC', name: 'Kevin Castaño', ovr: 77 },
      { pos: 'MEI', name: 'Mastantuono', ovr: 78 },
      { pos: 'PE', name: 'Colidio', ovr: 76 },
      { pos: 'ATA', name: 'Miguel Borja', ovr: 77 },
      { pos: 'PD', name: 'Driussi', ovr: 77 },
    ],
  },
]

const PLAYABLE_NATIONS = [
  { code: 'BRA', name: 'Brasil', leagues: 'Séries A–D + Estaduais' },
  { code: 'ESP', name: 'Espanha', leagues: '5 Divisões Oficiais' },
  { code: 'ENG', name: 'Inglaterra', leagues: '5 Divisões Oficiais' },
  { code: 'ITA', name: 'Itália', leagues: 'Serie A & B' },
  { code: 'GER', name: 'Alemanha', leagues: 'Bundesliga 1 & 2' },
  { code: 'FRA', name: 'França', leagues: 'Ligue 1 & 2' },
  { code: 'POR', name: 'Portugal', leagues: 'Liga Portugal 1 & 2' },
  { code: 'NED', name: 'Países Baixos', leagues: 'Eredivisie & Eerste' },
  { code: 'ARG', name: 'Argentina', leagues: 'Primera & Nacional' },
  { code: 'MEX', name: 'México', leagues: 'Liga MX & Expansión' },
  { code: 'USA', name: 'Estados Unidos', leagues: 'MLS & USL' },
  { code: 'KSA', name: 'Arábia Saudita', leagues: 'Pro League & 1ª Div.' },
  { code: 'COL', name: 'Colômbia', leagues: 'Categoría Primera A' },
  { code: 'URU', name: 'Uruguai', leagues: 'Primera División' },
  { code: 'CHI', name: 'Chile', leagues: 'Primera División' },
  { code: 'JPN', name: 'Japão', leagues: 'J1 & J2 League' },
]

const CHALLENGES = [
  {
    slug: 'serie-d',
    tag: 'LENDÁRIO',
    title: 'Milagre da Série D',
    desc: 'Comece na 4ª divisão brasileira com reputação amadora e leve o clube até a Libertadores.',
    badgeClass: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
  },
  {
    slug: 'financial-crisis',
    tag: 'SOBREVIVÊNCIA',
    title: 'Crise Financeira & Transfer Ban',
    desc: 'Equilibre a folha salarial, renegocie dívidas no Onze Capital Bank e evite perder pontos.',
    badgeClass: 'border-rose-500/40 text-rose-400 bg-rose-500/10',
  },
  {
    slug: 'youth-project',
    tag: 'VISÃO DE FUTURO',
    title: 'Projeto Base Sub-21 (5★)',
    desc: 'Monte uma comissão técnica 5★ para fazer joias da base ultrapassarem seu potencial máximo.',
    badgeClass: 'border-sky-500/40 text-sky-400 bg-sky-500/10',
  },
  {
    slug: 'world-dominance',
    tag: 'GLÓRIA SUPREMA',
    title: 'Rumo ao Super Mundial da FIFA',
    desc: 'Conquiste Liga, Continental e o Super Mundial de Clubes da FIFA valendo € 40 milhões.',
    badgeClass: 'border-amber-400/50 text-amber-300 bg-amber-500/10',
  },
]

export function HomeStorytelling() {
  const { t } = useLocale()
  const [scrollPct, setScrollPct] = useState(0)
  const [activeClubKey, setActiveClubKey] = useState('corinthians')
  const [formation, setFormation] = useState<FormationKey>('4-3-3')

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight
      setScrollPct(h > 0 ? Math.min(100, Math.round((window.scrollY / h) * 100)) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const activeClub = SHOWCASE_CLUBS.find((c) => c.key === activeClubKey) || SHOWCASE_CLUBS[0]
  const coords = FORMATION_COORDS[formation]
  const avgOvr = Math.round(activeClub.xi.reduce((acc, p) => acc + p.ovr, 0) / activeClub.xi.length)

  return (
    <div className="flex flex-col min-h-screen bg-[#060A12] text-foreground selection:bg-emerald-500/30 overflow-x-hidden">
      {/* Barra de Progresso Narrativa no Scroll */}
      <div className="fixed top-0 left-0 right-0 h-1 z-[60] bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 via-teal-300 to-amber-400 transition-all duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Header Cinematográfico com os 4 Atos */}
      <header className="px-4 sm:px-6 h-20 flex items-center border-b border-white/10 bg-[#060A12]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto max-w-6xl flex items-center justify-between gap-4">
          <Link className="flex items-center gap-3 group" href="/">
            <img
              src="/logo.png"
              alt="Onze Manager"
              className="h-11 w-11 rounded-xl shadow-lg shadow-emerald-500/25 transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col leading-none">
              <span className="font-black tracking-tight text-base sm:text-lg text-white">
                ONZE MANAGER
              </span>
              <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.24em] text-emerald-400 font-semibold mt-0.5">
                Tactical Football Studio
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold uppercase tracking-wider text-slate-300">
            <a href="#ato-1" className="hover:text-emerald-400 transition-colors">
              Ato I · Os Onze
            </a>
            <a href="#ato-2" className="hover:text-emerald-400 transition-colors">
              Ato II · Mercado
            </a>
            <a href="#ato-3" className="hover:text-emerald-400 transition-colors">
              Ato III · Pressão
            </a>
            <a href="#ato-4" className="hover:text-amber-300 transition-colors">
              Ato IV · Glória
            </a>
            <a href="#ato-5" className="hover:text-emerald-400 transition-colors">
              Ato V · Desafios
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/saves">
              <Button variant="ghost" className="hidden sm:inline-flex text-sm text-slate-200 hover:text-white">
                {t('home.careers')}
              </Button>
            </Link>
            <Link href="/saves/new">
              <Button className="font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/30 gap-1">
                {t('home.ctaEnter')}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* HERO FULL-SCREEN CINEMATOGRÁFICO — ESTÁDIO 3D 11x11 AO VIVO */}
        <section className="relative min-h-[92vh] flex flex-col justify-between overflow-hidden border-b border-white/10">
          {/* Canvas 3D Interativo em Tempo Real (bem nítido e imersivo) */}
          <div className="absolute inset-0 z-0 opacity-100">
            <TacticalPitch3DCanvas />
          </div>
          {/* Vinheta apenas nas bordas para o gramado 3D brilhar no centro */}
          <div className="absolute inset-0 z-[1] bg-gradient-to-b from-[#060A12]/80 via-[#060A12]/35 to-[#060A12] pointer-events-none" />

          <div className="container relative z-10 mx-auto max-w-5xl px-4 sm:px-6 pt-16 sm:pt-24 pb-10 text-center space-y-8 my-auto">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-400/40 bg-[#060A12]/70 backdrop-blur-md px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-300 shadow-lg shadow-emerald-500/10">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              {t('home.badge')}
            </div>

            <h1 className="text-5xl sm:text-7xl lg:text-[5.25rem] font-black tracking-tight leading-[0.98] text-white drop-shadow-[0_12px_36px_rgba(0,0,0,0.9)]">
              {t('home.title1')}
              <br />
              <span className="bg-gradient-to-r from-emerald-400 via-teal-200 to-amber-300 bg-clip-text text-transparent">
                {t('home.title2')}
              </span>
            </h1>

            <div className="max-w-2xl mx-auto space-y-3">
              <p className="text-base sm:text-xl text-slate-200/95 leading-relaxed drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
                {t('home.subtitle')}
              </p>
              <p className="text-sm sm:text-base font-semibold italic text-amber-200/90 tracking-wide drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                {t('home.tagline')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link href="/saves/new">
                <Button
                  size="lg"
                  className="h-14 px-10 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-2xl shadow-emerald-500/40 group"
                >
                  {t('home.ctaStart')}
                  <ChevronRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>
              <Link href="/saves">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 px-8 text-base border-white/25 bg-[#060A12]/60 hover:bg-white/10 text-white backdrop-blur-md"
                >
                  {t('home.ctaContinue')}
                </Button>
              </Link>
            </div>

            <div className="pt-2 flex flex-col items-center gap-2 text-xs text-slate-300/80">
              <span>{t('home.freeNote')}</span>
              <a
                href="#ato-1"
                className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-bold uppercase tracking-widest text-[10px] mt-2 animate-bounce"
              >
                Começar a Jornada <ChevronDown className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Faixa Cinematográfica de Escala Real na Base do Hero */}
          <div className="relative z-10 border-t border-white/10 bg-[#060A12]/80 backdrop-blur-md">
            <div className="container mx-auto max-w-6xl px-4 sm:px-6 py-4 grid grid-cols-2 sm:grid-cols-5 gap-4 text-center">
              {[
                { val: '16', label: 'Países Jogáveis (Clubes)' },
                { val: '91', label: 'Seleções FIFA (M & F)' },
                { val: '756', label: 'Clubes Reais' },
                { val: '16.800+', label: 'Jogadores Reais' },
                { val: '115+', label: 'Competições Oficiais' },
              ].map((stat) => (
                <div key={stat.label} className="last:col-span-2 sm:last:col-span-1">
                  <div className="text-xl sm:text-2xl font-black text-emerald-400">{stat.val}</div>
                  <div className="text-[11px] text-slate-400 font-medium">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ATO I — A PRANCHETA & OS ONZE EM CAMPO */}
        <section id="ato-1" className="py-24 border-b border-white/5 relative">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.26em] text-emerald-400">
                  <span className="h-px w-8 bg-emerald-400" />
                  Ato I — A Prancheta & Os Onze
                </div>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                  O vestiário silencia. Onze camisas esperam a sua voz.
                </h2>
              </div>
              <p className="text-slate-400 max-w-md text-sm sm:text-base leading-relaxed">
                A dez minutos do apito inicial, não existe sorte — existe o seu plano. Mova cada
                peça no gramado, segure o fôlego no VAR e faça a substituição que muda uma era.
              </p>
            </div>

            {/* Prancheta Interativa COMPLETA com os 11 Titulares Reais */}
            <div className="rounded-3xl border border-emerald-500/25 bg-[#0B1220] p-5 sm:p-8 shadow-2xl space-y-6">
              {/* Controles de Clube + Formação */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  {SHOWCASE_CLUBS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setActiveClubKey(c.key)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                        activeClubKey === c.key
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/25'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:border-emerald-500/40'
                      }`}
                    >
                      <CountryFlag code={c.countryCode} className="w-4 h-3 shrink-0" />
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10 self-start md:self-auto">
                  {(['4-3-3', '4-4-2', '3-5-2'] as FormationKey[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormation(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                        formation === f
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-8 lg:grid-cols-12 items-center">
                {/* Campo Completo com TODOS OS 11 JOGADORES REAIS */}
                <div className="lg:col-span-7">
                  <div className="relative rounded-2xl border border-emerald-500/35 bg-gradient-to-b from-[#063826] via-[#084c33] to-[#063826] aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden shadow-inner">
                    {/* Faixas de gramado */}
                    <div
                      className="absolute inset-0 opacity-20 pointer-events-none"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(180deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 32px, transparent 32px, transparent 64px)',
                      }}
                    />
                    {/* Linhas oficiais do campo */}
                    <div className="absolute inset-3 border-2 border-white/25 rounded-lg pointer-events-none" />
                    <div className="absolute left-3 right-3 top-1/2 h-0.5 bg-white/25 pointer-events-none" />
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-white/25 pointer-events-none" />
                    <div className="absolute left-1/2 top-3 -translate-x-1/2 w-36 sm:w-44 h-12 sm:h-14 border-b-2 border-x-2 border-white/25 pointer-events-none" />
                    <div className="absolute left-1/2 bottom-3 -translate-x-1/2 w-36 sm:w-44 h-12 sm:h-14 border-t-2 border-x-2 border-white/25 pointer-events-none" />

                    {/* OS 11 TITULARES REAIS */}
                    {activeClub.xi.map((player, idx) => {
                      const pos = coords[idx] || { x: 50, y: 50 }
                      const isGk = idx === 0
                      return (
                        <div
                          key={`${activeClub.key}-${player.name}`}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-500 ease-out"
                          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                        >
                          <div
                            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full font-black text-xs flex items-center justify-center shadow-lg border-2 ${
                              isGk
                                ? 'bg-amber-400 text-slate-950 border-white shadow-amber-500/40'
                                : 'bg-emerald-500 text-slate-950 border-white shadow-emerald-500/40'
                            }`}
                          >
                            {player.ovr}
                          </div>
                          <div className="mt-0.5 px-1.5 py-0.5 rounded bg-[#060A12]/85 border border-white/10 text-[9px] sm:text-[10px] font-bold text-white whitespace-nowrap shadow">
                            <span className="text-emerald-400 mr-1">{player.pos}</span>
                            {player.name}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Painel Lateral do Clube + Pilares Táticos */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-white/10 bg-white/[0.03]">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest name={activeClub.name} size={46} />
                      <div className="min-w-0">
                        <div className="font-black text-xl text-white truncate">{activeClub.name}</div>
                        <div className="text-xs text-slate-400 truncate">{activeClub.league}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Força XI</div>
                      <div className="text-2xl font-black text-emerald-400">{avgOvr}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <div className="text-slate-400">Orçamento Inicial</div>
                      <div className="font-black text-base text-white mt-0.5">{activeClub.budget}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                      <div className="text-slate-400">Esquema Tático</div>
                      <div className="font-black text-base text-emerald-400 mt-0.5">{formation} · 11 Titulares</div>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    {[
                      { icon: Shield, text: 'Arraste os 11 titulares livremente + limite oficial de estrangeiros por liga' },
                      { icon: Activity, text: 'Campo 2D ao vivo com VAR, acréscimos reais, clima e público pagante' },
                      { icon: Star, text: 'Comissão Técnica & Departamento Médico 5★ para evoluir joias e evitar lesões' },
                    ].map((feat) => {
                      const Icon = feat.icon
                      return (
                        <div key={feat.text} className="flex items-start gap-2.5 text-slate-300">
                          <Icon className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span className="text-xs sm:text-sm leading-snug">{feat.text}</span>
                        </div>
                      )
                    })}
                  </div>

                  <Link href="/saves/new" className="block pt-1">
                    <Button className="w-full h-11 font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950">
                      Assumir o {activeClub.name} Agora
                      <ChevronRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ATO II — O UNIVERSO REAL & O MERCADO VIVO */}
        <section id="ato-2" className="py-24 border-b border-white/5 bg-white/[0.015]">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.26em] text-emerald-400">
                  <span className="h-px w-8 bg-emerald-400" />
                  Ato II — O Universo & O Mercado
                </div>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                  Enquanto o mundo dorme, o mercado decide campeões
                </h2>
              </div>
              <p className="text-slate-400 max-w-md text-sm sm:text-base leading-relaxed">
                16 países jogáveis e outras 24 nações continentais rodando ao mesmo tempo em câmbio
                real (R$, € e £). Cada negociação pode mudar o destino do seu clube.
              </p>
            </div>

            {/* Vitrine dos 16 Países Jogáveis */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
              {PLAYABLE_NATIONS.map((n) => (
                <Link
                  key={n.code}
                  href="/saves/new"
                  className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0B1220] px-4 py-3.5 hover:border-emerald-500/45 hover:bg-emerald-500/[0.04] transition-all"
                >
                  <CountryFlag code={n.code} className="w-7 h-5 rounded-sm shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate group-hover:text-emerald-300">
                      {n.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{n.leagues}</div>
                  </div>
                </Link>
              ))}
            </div>

            {/* 3 Mecânicas Viciantes de Mercado */}
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: SearchCheck,
                  tag: 'JANELAS & DEADLINE DAY',
                  title: 'A Corrida Contra o Relógio',
                  desc: 'Faltam horas para o fechamento da janela no seu país. Seu olheiro voltou com o relatório secreto daquela joia escondida — é agora ou só na próxima temporada.',
                },
                {
                  icon: Handshake,
                  tag: 'A MESA DE NEGOCIAÇÃO',
                  title: 'Olho no Olho com o Rival',
                  desc: 'Cada oferta muda o clima na sala. Ofereça percentual de revenda futura para destravar o acordo, pague a multa rescisória à vista ou feche um empréstimo com opção de compra.',
                },
                {
                  icon: Globe2,
                  tag: 'LEI BOSMAN (€ 0)',
                  title: 'O Golpe de Mestre Gratuito',
                  desc: 'Nos últimos seis meses de contrato, você chega antes dos gigantes, enfrenta a renovação de última hora do clube atual e arranca um craque sem pagar um centavo.',
                },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl border border-white/10 bg-[#0B1220] p-7 space-y-4 hover:border-emerald-500/40 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-emerald-400" />
                      </div>
                      <span className="text-[10px] font-black tracking-widest text-emerald-300/80">
                        {card.tag}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white">{card.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{card.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ATO III — A PRESSÃO DO VESTIÁRIO & DA DIRETORIA */}
        <section id="ato-3" className="py-24 border-b border-white/5">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.26em] text-amber-400">
                <span className="h-px w-8 bg-amber-400" />
                Ato III — A Pressão Real
                <span className="h-px w-8 bg-amber-400" />
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Vencer é obrigação. Sobreviver é para poucos.
              </h2>
              <p className="text-slate-400 text-sm sm:text-base">
                Quando as luzes do estádio se apagam, começa o jogo mais difícil: manter o clube vivo, o vestiário fechado e a torcida do seu lado.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Landmark,
                  color: 'text-rose-400',
                  title: 'Fair Play & O Peso do Caixa',
                  desc: 'Amplie o estádio, negocie cotas de TV e respeite o Fair Play Financeiro. Um passo errado no banco traz Transfer Ban, perda de pontos e fúria nas arquibancadas.',
                },
                {
                  icon: AlertTriangle,
                  color: 'text-orange-400',
                  title: 'Os Microfones da Coletiva',
                  desc: 'Luzes na cara após um clássico tenso. Cada frase sua vira manchete na manhã seguinte — pode incendiar o vestiário, blindar o elenco ou irritar a diretoria.',
                },
                {
                  icon: Smartphone,
                  color: 'text-emerald-400',
                  title: 'O Celular Não Para',
                  desc: 'Depois de uma grande campanha, o telefone vibra no bolso: propostas reais de clubes maiores e convites oficiais de seleções disputando o seu trabalho.',
                },
                {
                  icon: UserCheck,
                  color: 'text-sky-400',
                  title: 'Lendas à Beira do Campo',
                  desc: 'Mais de 283 técnicos reais comandando o futebol mundial. Assuma como o treinador oficial do clube ou escreva sua própria lenda enfrentando todos eles.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/10 bg-[#0B1220] p-6 space-y-3 hover:border-white/25 transition-colors"
                  >
                    <Icon className={`h-6 w-6 ${item.color}`} />
                    <h3 className="font-bold text-base text-white">{item.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ATO IV — A GLÓRIA ETERNA & MODOS DE DESAFIO */}
        <section id="ato-4" className="py-24 relative overflow-hidden">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.26em] text-emerald-400">
                <span className="h-px w-8 bg-emerald-400" />
                Ato IV — A Glória Eterna
                <span className="h-px w-8 bg-emerald-400" />
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Da 4ª divisão ao grito de campeão do mundo
              </h2>
              <p className="text-slate-400 text-sm sm:text-base">
                Cada decisão, cada gol nos acréscimos e cada noite sem dormir constroem o momento em que a taça finalmente sobe nas suas mãos.
              </p>
            </div>

            {/* Bloco Destaque: Funde o Seu Próprio Clube do Zero (até 27 atletas) */}
            <div className="rounded-3xl border border-violet-400/30 bg-gradient-to-br from-violet-500/[0.08] via-[#0B1220] to-emerald-500/[0.08] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-violet-300">
                  <Shield className="h-4 w-4" />
                  Funde o Seu Próprio Clube · Da Última Divisão ao Mundo
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                  Dê um nome ao seu sonho. Construa um gigante a partir do zero.
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Batize o seu clube, inaugure o seu estádio, escolha a federação estadual entre as 27 do Brasil e escale até 27 jogadores criados por você — todos começando com 60 OVR e potencial secreto na divisão de acesso. Sem atalhos, sem comprar vaga na elite: cada acesso, cada estádio cheio e cada taça será conquistada no suor.
                </p>
              </div>
              <Link href="/saves/new" className="shrink-0">
                <Button size="lg" className="font-black bg-violet-500 hover:bg-violet-400 text-white gap-1.5">
                  Fundar Meu Clube <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            {/* Bloco Destaque: Crie Seu Próprio Jogador (65 OVR -> POT 99) */}
            <div className="rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/[0.08] via-[#0B1220] to-sky-500/[0.08] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-emerald-400">
                  <Star className="h-4 w-4" />
                  Crie o Seu Próprio Jogador · 65 OVR → Potencial 99
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                  Coloque o seu nome no gramado. E assista à sua própria lenda nascer.
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Escolha um técnico real e crie a si mesmo como uma joia de 16 a 20 anos — no seu clube ou em qualquer rival do planeta. Enquanto vestir a sua camisa, você lapida cada passo rumo à Bola de Ouro. Se um gigante europeu bater à porta e levar você, a IA do universo assume o destino do seu jogador — até o dia em que seus caminhos se cruzarem de novo.
                </p>
              </div>
              <Link href="/saves/new" className="shrink-0">
                <Button size="lg" className="font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 gap-1.5">
                  Criar Minha Joia (POT 99) <ChevronRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            {/* Bloco Destaque: 91 Seleções FIFA (Masculino & Feminino) + Copa do Mundo 2026 */}
            <div className="rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.08] via-[#0B1220] to-emerald-500/[0.08] p-6 sm:p-8 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-amber-300">
                    <Crown className="h-4 w-4" />
                    91 Seleções FIFA · Masculino &amp; Feminino (6 Confederações)
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-white">
                    O hino toca. Um país inteiro respira a sua convocação.
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                    Comande seu clube e uma Seleção Masculina ou Feminina ao mesmo tempo, escolha 23 nomes reais, supere cortes de lesão na véspera da estreia e leve uma nação inteira às lágrimas na Copa do Mundo de 2026, Copa América, Euro, AFCON, Copa da Ásia e Copa Ouro.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {['BRA', 'ARG', 'ESP', 'ENG', 'FRA', 'GER', 'USA', 'JPN', 'MAR', 'COD', 'RSA', 'NZL'].map((code) => (
                    <CountryFlag key={code} code={code} className="w-8 h-5 rounded shadow" />
                  ))}
                </div>
              </div>
            </div>

            {/* Destaque rápido de Taças & Cerimônia */}
            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: CalendarCheck2,
                  title: 'O Frio na Barriga do Sorteio',
                  desc: 'As bolinhas giram nas datas reais das federações. Estaduais, Copas, Libertadores e Champions ganham vida com o chaveamento oficial da temporada.',
                },
                {
                  icon: Trophy,
                  title: 'A Noite da Volta Olímpica',
                  desc: 'Quando a matemática confirma o título antecipado ou o apito encerra a grande final, a taça oficial sobe diante da sua torcida e entra para a eternidade.',
                },
                {
                  icon: Crown,
                  title: 'Noite da Bola de Ouro',
                  desc: 'O envelope se abre e o teatro silencia. Quando o nome do seu craque — ou o seu — ecoa no palco sob os aplausos do planeta, você sabe que marcou uma geração.',
                },
              ].map((h) => {
                const Icon = h.icon
                return (
                  <div
                    key={h.title}
                    className="rounded-2xl border border-amber-400/20 bg-gradient-to-b from-amber-500/[0.06] to-[#0B1220] p-6 space-y-2.5"
                  >
                    <Icon className="h-5 w-5 text-amber-400" />
                    <h3 className="font-bold text-base text-white">{h.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{h.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ATO V — OS DESAFIOS REAIS (MODOS COM SORTEIO AUTOMÁTICO DE CLUBE & CENÁRIO) */}
        <section id="ato-5" className="py-24 border-t border-white/5 bg-white/[0.015] relative overflow-hidden">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.26em] text-emerald-400">
                <span className="h-px w-8 bg-emerald-400" />
                Ato V — O Teste Definitivo
                <span className="h-px w-8 bg-emerald-400" />
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Qualquer um vence com caixa infinito. E você?
              </h2>
              <p className="text-slate-400 text-sm sm:text-base">
                Escolha um desafio e o jogo sorteia automaticamente o seu clube e aplica o cenário real na hora — dívidas, Transfer Ban, base Sub-21 ou a pressão pelo título mundial.
              </p>
            </div>

            {/* 4 Desafios Jogáveis Reais */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CHALLENGES.map((ch) => (
                <Link
                  key={ch.slug}
                  href={`/saves/new?challenge=${ch.slug}`}
                  className="group rounded-2xl border border-white/10 bg-[#0B1220] p-5 flex flex-col justify-between gap-4 hover:border-emerald-400/50 hover:-translate-y-1 transition-all"
                >
                  <div className="space-y-2.5">
                    <Badge variant="outline" className={`text-[10px] font-black ${ch.badgeClass}`}>
                      {ch.tag}
                    </Badge>
                    <h3 className="font-bold text-base text-white group-hover:text-emerald-300 transition-colors">
                      {ch.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{ch.desc}</p>
                  </div>
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                    Aceitar Desafio <ChevronRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              ))}
            </div>

            {/* Convite Final Cinematográfico */}
            <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/75 via-[#0B1220] to-amber-950/35 p-8 sm:p-14 text-center space-y-6">
              <Globe2 className="h-11 w-11 text-emerald-400 mx-auto" />
              <h3 className="text-2xl sm:text-4xl font-black text-white max-w-2xl mx-auto leading-tight">
                O vestiário está esperando. Pronto para começar a sua era?
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                <Link href="/saves/new">
                  <Button
                    size="lg"
                    className="h-14 px-10 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-2xl shadow-emerald-500/35"
                  >
                    Começar Carreira Agora
                  </Button>
                </Link>
                <Link href="/saves">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-14 px-8 text-base border-white/20 text-white hover:bg-white/10"
                  >
                    Abrir Carreiras Salvas
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Institucional */}
      <footer className="border-t border-white/10 bg-[#050810] py-10">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Onze Manager" className="h-9 w-9 rounded-lg" />
            <div>
              <div className="text-sm font-black tracking-tight text-white">ONZE MANAGER</div>
              <div className="text-xs text-slate-400">
                © 2026 Onze Manager Studios — Tactical Football Studio. Todos os direitos reservados.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-400">
            <Link href="/saves" className="hover:text-white transition-colors">
              Central de Carreiras
            </Link>
            <Link href="/saves/new" className="hover:text-white transition-colors">
              Novo Jogo
            </Link>
            <a href="#ato-5" className="hover:text-white transition-colors">
              Desafios
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
