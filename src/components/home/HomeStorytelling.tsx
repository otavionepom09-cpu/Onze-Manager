'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  ChevronRight,
  Crown,
  Globe2,
  Landmark,
  SearchCheck,
  Shield,
  Smartphone,
  UserCheck,
} from 'lucide-react'
import { TacticalPitch3DCanvas } from './TacticalPitch3DCanvas'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { ClubCrest } from '@/components/domain/ClubCrest'

const PLAYABLE_NATIONS = [
  { code: 'BRA', name: 'Brasil', leagues: 'Séries A–D + 27 Estaduais' },
  { code: 'ESP', name: 'Espanha', leagues: '5 Divisões + Copa del Rey' },
  { code: 'ENG', name: 'Inglaterra', leagues: '5 Divisões + FA & EFL Cup' },
  { code: 'ITA', name: 'Itália', leagues: 'Serie A & B + Coppa Italia' },
  { code: 'GER', name: 'Alemanha', leagues: 'Bundesliga 1 & 2 + DFB-Pokal' },
  { code: 'FRA', name: 'França', leagues: 'Ligue 1 & 2 + Coupe de France' },
  { code: 'POR', name: 'Portugal', leagues: 'Liga Portugal 1 & 2 + Taça' },
  { code: 'NED', name: 'Países Baixos', leagues: 'Eredivisie & Eerste Divisie' },
  { code: 'ARG', name: 'Argentina', leagues: 'Primera & Primera Nacional' },
  { code: 'MEX', name: 'México', leagues: 'Liga MX & Expansión' },
  { code: 'USA', name: 'Estados Unidos', leagues: 'MLS & USL Championship' },
  { code: 'KSA', name: 'Arábia Saudita', leagues: 'Pro League & 1ª Divisão' },
  { code: 'COL', name: 'Colômbia', leagues: 'Categoría Primera A' },
  { code: 'URU', name: 'Uruguai', leagues: 'Primera División' },
  { code: 'CHI', name: 'Chile', leagues: 'Primera División' },
  { code: 'JPN', name: 'Japão', leagues: 'J1 & J2 League' },
]

interface ShowcaseClub {
  key: string
  name: string
  countryCode: string
  league: string
  currency: string
  budget: string
  ovr: number
  accent: string
  players: { pos: string; name: string; age: number; ovr: number; pot: number; x: number; y: number }[]
}

const SHOWCASE_CLUBS: ShowcaseClub[] = [
  {
    key: 'corinthians',
    name: 'Corinthians',
    countryCode: 'BRA',
    league: 'Brasileirão Série A • Brasil',
    currency: 'R$',
    budget: 'R$ 150 mi',
    ovr: 77,
    accent: 'from-zinc-200/20 to-emerald-500/10',
    players: [
      { pos: 'ATA', name: 'Memphis Depay', age: 32, ovr: 80, pot: 80, x: 50, y: 18 },
      { pos: 'MEI', name: 'Rodrigo Garro', age: 28, ovr: 78, pot: 79, x: 30, y: 42 },
      { pos: 'MC', name: 'Breno Bidon', age: 21, ovr: 78, pot: 86, x: 70, y: 46 },
      { pos: 'GOL', name: 'Hugo Souza', age: 27, ovr: 76, pot: 79, x: 50, y: 82 },
    ],
  },
  {
    key: 'realmadrid',
    name: 'Real Madrid',
    countryCode: 'ESP',
    league: 'LaLiga • Espanha',
    currency: '€',
    budget: '€ 210 mi',
    ovr: 90,
    accent: 'from-amber-400/20 to-sky-500/10',
    players: [
      { pos: 'ATA', name: 'Kylian Mbappé', age: 28, ovr: 92, pot: 93, x: 50, y: 16 },
      { pos: 'PE', name: 'Vinícius Júnior', age: 26, ovr: 92, pot: 93, x: 22, y: 28 },
      { pos: 'MEI', name: 'Jude Bellingham', age: 23, ovr: 92, pot: 95, x: 52, y: 45 },
      { pos: 'MC', name: 'Federico Valverde', age: 28, ovr: 90, pot: 90, x: 76, y: 56 },
    ],
  },
  {
    key: 'arsenal',
    name: 'Arsenal',
    countryCode: 'ENG',
    league: 'Premier League • Inglaterra',
    currency: '£',
    budget: '£ 165 mi',
    ovr: 88,
    accent: 'from-rose-500/20 to-amber-500/10',
    players: [
      { pos: 'PD', name: 'Bukayo Saka', age: 25, ovr: 92, pot: 93, x: 78, y: 26 },
      { pos: 'MEI', name: 'Martin Ødegaard', age: 28, ovr: 89, pot: 89, x: 52, y: 42 },
      { pos: 'ZAG', name: 'William Saliba', age: 25, ovr: 89, pot: 92, x: 64, y: 72 },
      { pos: 'ZAG', name: 'Gabriel Magalhães', age: 29, ovr: 89, pot: 89, x: 36, y: 72 },
    ],
  },
  {
    key: 'bayern',
    name: 'Bayern Munich',
    countryCode: 'GER',
    league: 'Bundesliga • Alemanha',
    currency: '€',
    budget: '€ 175 mi',
    ovr: 88,
    accent: 'from-red-500/20 to-rose-500/10',
    players: [
      { pos: 'ATA', name: 'Harry Kane', age: 33, ovr: 90, pot: 90, x: 50, y: 18 },
      { pos: 'MEI', name: 'Jamal Musiala', age: 23, ovr: 89, pot: 94, x: 36, y: 40 },
      { pos: 'PD', name: 'Michael Olise', age: 25, ovr: 87, pot: 91, x: 76, y: 30 },
      { pos: 'VOL', name: 'Joshua Kimmich', age: 31, ovr: 88, pot: 88, x: 52, y: 64 },
    ],
  },
  {
    key: 'river',
    name: 'River Plate',
    countryCode: 'ARG',
    league: 'Liga Profesional • Argentina',
    currency: '€',
    budget: '€ 42 mi',
    ovr: 78,
    accent: 'from-red-500/20 to-zinc-200/10',
    players: [
      { pos: 'ATA', name: 'Miguel Borja', age: 33, ovr: 77, pot: 77, x: 50, y: 18 },
      { pos: 'MEI', name: 'Franco Mastantuono', age: 19, ovr: 78, pot: 89, x: 68, y: 38 },
      { pos: 'MC', name: 'Kevin Castaño', age: 26, ovr: 77, pot: 81, x: 38, y: 52 },
      { pos: 'ZAG', name: 'Paulo Díaz', age: 32, ovr: 78, pot: 78, x: 50, y: 74 },
    ],
  },
]

const CHALLENGES = [
  {
    slug: 'serie-d',
    tag: 'LENDÁRIO',
    title: 'Milagre da Série D',
    desc: 'Comece na 4ª divisão brasileira com orçamento curto e leve o clube até a Libertadores.',
    badgeClass: 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10',
  },
  {
    slug: 'financial-crisis',
    tag: 'SOBREVIVÊNCIA',
    title: 'Crise Financeira & Transfer Ban',
    desc: 'Equilibre a folha salarial, renegocie dívidas no banco e evite perda de pontos.',
    badgeClass: 'border-rose-500/40 text-rose-400 bg-rose-500/10',
  },
  {
    slug: 'youth-project',
    tag: 'BASE 5★',
    title: 'Projeto Base Sub-21',
    desc: 'Monte uma comissão técnica 5★ para fazer joias da base ultrapassarem seu potencial máximo.',
    badgeClass: 'border-sky-500/40 text-sky-400 bg-sky-500/10',
  },
  {
    slug: 'world-dominance',
    tag: 'MUNDIAL',
    title: 'Rumo ao Super Mundial da FIFA',
    desc: 'Conquiste Liga, Continental e o Super Mundial de Clubes da FIFA valendo € 40 milhões.',
    badgeClass: 'border-amber-400/50 text-amber-300 bg-amber-500/10',
  },
]

export function HomeStorytelling() {
  const { t } = useLocale()
  const [activeClubKey, setActiveClubKey] = useState('corinthians')

  const activeClub = SHOWCASE_CLUBS.find((c) => c.key === activeClubKey) || SHOWCASE_CLUBS[0]

  return (
    <div className="flex flex-col min-h-screen bg-[#060A12] text-foreground selection:bg-emerald-500/30 overflow-x-hidden">
      {/* Header Limpo e Essencial */}
      <header className="px-4 sm:px-6 h-18 flex items-center border-b border-white/10 bg-[#060A12]/85 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto max-w-6xl flex items-center justify-between gap-4">
          <Link className="flex items-center gap-3 group" href="/">
            <img
              src="/logo.png"
              alt="Onze Manager"
              className="h-10 w-10 rounded-xl shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col leading-none">
              <span className="font-black tracking-tight text-base sm:text-lg text-white">
                ONZE MANAGER
              </span>
              <span className="text-[9px] uppercase tracking-[0.24em] text-emerald-400 font-semibold mt-0.5">
                Football Management
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#universo" className="hover:text-white transition-colors">
              Ligas & Países
            </a>
            <a href="#recursos" className="hover:text-white transition-colors">
              Recursos
            </a>
            <a href="#desafios" className="hover:text-white transition-colors">
              Desafios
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
              <Button className="font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25 gap-1">
                {t('home.ctaEnter')}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* HERO SPLIT-SCREEN: COPY DIRETO + PRANCHETA VIVA INTERATIVA */}
        <section className="relative overflow-hidden border-b border-white/10">
          {/* Campo 3D Sutil ao Fundo */}
          <div className="absolute inset-0 z-0 opacity-35 pointer-events-none">
            <TacticalPitch3DCanvas />
          </div>
          {/* Glow Radial Esmeralda */}
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full bg-emerald-500/10 blur-[120px] pointer-events-none z-[1]" />
          <div className="absolute inset-0 z-[1] bg-gradient-to-b from-[#060A12]/70 via-[#060A12]/60 to-[#060A12] pointer-events-none" />

          <div className="container relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-14 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-12 items-center">
              {/* Esquerda: Mensagem Principal */}
              <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {t('home.badge')}
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.04] text-white">
                  {t('home.title1')}
                  <br />
                  <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                    {t('home.title2')}
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  {t('home.subtitle')}
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
                  <Link href="/saves/new" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto h-13 px-8 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl shadow-emerald-500/30 group"
                    >
                      {t('home.ctaStart')}
                      <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Button>
                  </Link>
                  <Link href="/saves" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full sm:w-auto h-13 px-7 text-base border-white/15 bg-white/5 hover:bg-white/10 text-white"
                    >
                      {t('home.ctaContinue')}
                    </Button>
                  </Link>
                </div>

                {/* Métricas essenciais em linha limpa */}
                <div className="pt-4 grid grid-cols-3 gap-3 max-w-md mx-auto lg:mx-0 border-t border-white/10">
                  <div>
                    <div className="text-2xl font-black text-white">16</div>
                    <div className="text-[11px] text-slate-400">Países jogáveis</div>
                  </div>
                  <div>
                    <div className="text-2xl font-black text-emerald-400">756</div>
                    <div className="text-[11px] text-slate-400">Clubes reais</div>
                  </div>
                  <div>
                    <div className="text-2xl font-black text-white">16.800+</div>
                    <div className="text-[11px] text-slate-400">Jogadores reais</div>
                  </div>
                </div>
              </div>

              {/* Direita: Preview Interativo do Clube & Campo Tático */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border border-white/15 bg-[#0B1220]/90 backdrop-blur-xl p-5 sm:p-6 shadow-2xl shadow-black/60 space-y-5">
                  {/* Seletor rápido de clubes */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {SHOWCASE_CLUBS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setActiveClubKey(c.key)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all flex items-center gap-1.5 shrink-0 ${
                          activeClubKey === c.key
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <CountryFlag code={c.countryCode} className="w-4 h-3 shrink-0" />
                        {c.name}
                      </button>
                    ))}
                  </div>

                  {/* Cabeçalho do Clube Selecionado */}
                  <div
                    className={`rounded-2xl border border-white/10 bg-gradient-to-br ${activeClub.accent} p-4 flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest name={activeClub.name} size={44} />
                      <div className="min-w-0">
                        <div className="font-black text-lg text-white truncate">{activeClub.name}</div>
                        <div className="text-xs text-slate-300 truncate">{activeClub.league}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Caixa</div>
                      <div className="font-black text-sm text-emerald-400">{activeClub.budget}</div>
                    </div>
                  </div>

                  {/* Mini-Campo Tático + Lista dos Craques */}
                  <div className="grid sm:grid-cols-12 gap-4 items-stretch">
                    {/* Mini Campo 2D */}
                    <div className="sm:col-span-5 relative rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/90 via-emerald-900/50 to-emerald-950/90 min-h-[195px] overflow-hidden">
                      {/* Linhas do campo */}
                      <div className="absolute inset-2.5 border border-emerald-400/25 rounded-lg pointer-events-none" />
                      <div className="absolute left-2.5 right-2.5 top-1/2 h-px bg-emerald-400/25 pointer-events-none" />
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border border-emerald-400/25 pointer-events-none" />
                      <div className="absolute left-1/2 top-2.5 -translate-x-1/2 w-20 h-8 border-b border-x border-emerald-400/25 pointer-events-none" />
                      <div className="absolute left-1/2 bottom-2.5 -translate-x-1/2 w-20 h-8 border-t border-x border-emerald-400/25 pointer-events-none" />

                      {/* Jogadores destacados no campo */}
                      {activeClub.players.map((p) => (
                        <div
                          key={p.name}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                          style={{ left: `${p.x}%`, top: `${p.y}%` }}
                        >
                          <div className="h-7 w-7 rounded-full bg-emerald-500 text-slate-950 font-black text-[11px] flex items-center justify-center shadow-lg shadow-emerald-500/40 border border-white/60">
                            {p.ovr}
                          </div>
                          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white whitespace-nowrap">
                            {p.name.split(' ').slice(-1)[0]}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Elenco Real */}
                    <div className="sm:col-span-7 space-y-2 flex flex-col justify-between">
                      {activeClub.players.map((p) => (
                        <div
                          key={p.name}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] border border-white/5 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Badge
                              variant="outline"
                              className="w-10 justify-center px-1 font-black text-[10px] text-emerald-400 border-emerald-500/35"
                            >
                              {p.pos}
                            </Badge>
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{p.name}</div>
                              <div className="text-[10px] text-slate-400">{p.age} anos • Pot. {p.pot}</div>
                            </div>
                          </div>
                          <span className="font-black text-base text-emerald-400 pl-2">{p.ovr}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rodapé do Card Preview */}
                  <div className="flex items-center justify-between pt-1 border-t border-white/10 text-xs">
                    <span className="text-slate-400">
                      Elenco real completo • Moeda <strong className="text-white">{activeClub.currency}</strong>
                    </span>
                    <Link
                      href="/saves/new"
                      className="font-bold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                    >
                      Assumir clube <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SEÇÃO 2 — UNIVERSO GLOBAL (16 PAÍSES JOGÁVEIS + 24 CONTINENTAIS) */}
        <section id="universo" className="py-20 border-b border-white/5">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                  <Globe2 className="h-4 w-4" />
                  Universo Vivo Mundial
                </div>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  16 países jogáveis, 99 competições oficiais
                </h2>
              </div>
              <p className="text-sm text-slate-400 max-w-md">
                Todas as ligas rodam simultaneamente no seu universo — mais 24 nações extras da
                CONMEBOL, UEFA e FIFA disputando Libertadores, Champions e Super Mundial.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
              {PLAYABLE_NATIONS.map((n) => (
                <Link
                  key={n.code}
                  href="/saves/new"
                  className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0B1220] px-4 py-3.5 hover:border-emerald-500/45 hover:bg-emerald-500/[0.04] transition-all"
                >
                  <CountryFlag code={n.code} className="w-7 h-5 rounded-sm shrink-0 shadow-sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate group-hover:text-emerald-300 transition-colors">
                      {n.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{n.leagues}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SEÇÃO 3 — BENTO GRID DOS RECURSOS ESSENCIAIS */}
        <section id="recursos" className="py-20 border-b border-white/5 bg-white/[0.015]">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                Tudo o que um manager precisa
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                Profundidade tática sem perder a fluidez
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Shield,
                  title: 'Prancheta Livre & Campo 2D',
                  desc: 'Arraste qualquer atleta no campo para mudar o estilo de jogo, acompanhe os 22 jogadores ao vivo e ajuste táticas e substituições no intervalo.',
                },
                {
                  icon: SearchCheck,
                  title: 'Olheiro, Negociação & Lei Bosman',
                  desc: 'Mande seu olheiro por 2 dias para revelar valores ocultos, negocie ao vivo com medidor de confiança e contrate de graça (€ 0) nos últimos 6 meses de contrato.',
                },
                {
                  icon: UserCheck,
                  title: 'Técnicos Reais ou Carreira Própria',
                  desc: 'Assuma o comando usando o técnico real do clube na temporada 2026 ou crie seu próprio treinador com foto e filosofia tática personalizada.',
                },
                {
                  icon: CalendarCheck2,
                  title: 'Regras e Sorteios Oficiais',
                  desc: 'Estaduais, Copa do Brasil, Pré-Libertadores, Champions, Europa League e Super Mundial sorteados automaticamente nas datas reais das federações.',
                },
                {
                  icon: Landmark,
                  title: 'Finanças Reais & Transfer Ban',
                  desc: 'Peça empréstimo bancário se o caixa apertar — mas atrasos geram Transfer Ban, perda de pontos e até rebaixamento administrativo.',
                },
                {
                  icon: Smartphone,
                  title: 'Celular do Técnico & Bola de Ouro',
                  desc: 'Receba propostas de emprego e ofertas por atletas direto no seu celular, com cerimônia da Bola de Ouro todo dia 3 de janeiro.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/10 bg-[#0B1220] p-6 space-y-3.5 hover:border-emerald-500/35 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-emerald-400" />
                    </div>
                    <h3 className="text-lg font-bold text-white">{item.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* SEÇÃO 4 — DESAFIOS & CTA FINAL */}
        <section id="desafios" className="py-20">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                  <Crown className="h-4 w-4" />
                  Modos de Desafio
                </div>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  Escolha um desafio ou jogue livre
                </h2>
              </div>
              <p className="text-sm text-slate-400 max-w-sm">
                704 clubes jogáveis disponíveis para carreira livre ou desafios temáticos.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CHALLENGES.map((ch) => (
                <Link
                  key={ch.slug}
                  href={`/saves/new?challenge=${ch.slug}`}
                  className="group rounded-2xl border border-white/10 bg-[#0B1220] p-5 flex flex-col justify-between gap-4 hover:border-emerald-400/50 hover:-translate-y-0.5 transition-all"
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

            {/* Banner CTA Final */}
            <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-r from-emerald-950/60 via-[#0B1220] to-[#0B1220] p-8 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-widest">
                  <Activity className="h-4 w-4" />
                  100% Gratuito no Navegador
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white">
                  O vestiário está pronto. Falta o treinador.
                </h3>
                <p className="text-sm text-slate-400">
                  Sem download, sem instalação e com salvamento automático na sua carreira.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                <Link href="/saves/new">
                  <Button
                    size="lg"
                    className="h-12 px-8 text-sm font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl shadow-emerald-500/25"
                  >
                    Começar Carreira Agora
                  </Button>
                </Link>
                <Link href="/saves">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-12 px-6 text-sm border-white/15 text-white hover:bg-white/10"
                  >
                    Minhas Carreiras
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Minimalista */}
      <footer className="border-t border-white/10 bg-[#050810] py-8">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Onze Manager" className="h-8 w-8 rounded-lg" />
            <div>
              <div className="text-sm font-black tracking-tight text-white">ONZE MANAGER</div>
              <div className="text-xs text-slate-400">
                © 2026 Onze Manager. Todos os direitos reservados.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-400">
            <Link href="/saves" className="hover:text-white transition-colors">
              Carreiras
            </Link>
            <Link href="/saves/new" className="hover:text-white transition-colors">
              Novo Jogo
            </Link>
            <a href="#universo" className="hover:text-white transition-colors">
              Ligas
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
