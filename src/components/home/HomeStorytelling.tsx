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
  Landmark,
  SearchCheck,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react'
import { TacticalPitch3DCanvas } from './TacticalPitch3DCanvas'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { CountryFlag } from '@/components/domain/CountryFlag'
import { ClubCrest } from '@/components/domain/ClubCrest'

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

const SHOWCASE_CLUBS = [
  {
    key: 'corinthians',
    name: 'Corinthians',
    countryCode: 'BRA',
    league: 'Brasileirão Série A • Brasil (Jogável)',
    currency: 'R$',
    players: [
      { pos: 'GOL', name: 'Hugo Souza', age: 27, ovr: 76, pot: 79 },
      { pos: 'MEI', name: 'Rodrigo Garro', age: 28, ovr: 78, pot: 79 },
      { pos: 'ATA', name: 'Memphis Depay', age: 32, ovr: 80, pot: 80 },
      { pos: 'MC', name: 'Breno Bidon', age: 21, ovr: 78, pot: 86 },
    ],
  },
  {
    key: 'realmadrid',
    name: 'Real Madrid',
    countryCode: 'ESP',
    league: 'LaLiga • Espanha (Jogável)',
    currency: '€',
    players: [
      { pos: 'ATA', name: 'Kylian Mbappé', age: 28, ovr: 92, pot: 93 },
      { pos: 'PE', name: 'Vinícius Júnior', age: 26, ovr: 92, pot: 93 },
      { pos: 'MEI', name: 'Jude Bellingham', age: 23, ovr: 92, pot: 95 },
      { pos: 'MC', name: 'Federico Valverde', age: 28, ovr: 90, pot: 90 },
    ],
  },
  {
    key: 'arsenal',
    name: 'Arsenal',
    countryCode: 'ENG',
    league: 'Premier League • Inglaterra (Jogável)',
    currency: '£',
    players: [
      { pos: 'PD', name: 'Bukayo Saka', age: 25, ovr: 92, pot: 93 },
      { pos: 'ZAG', name: 'Gabriel Magalhães', age: 29, ovr: 89, pot: 89 },
      { pos: 'ZAG', name: 'William Saliba', age: 25, ovr: 89, pot: 92 },
      { pos: 'MEI', name: 'Martin Ødegaard', age: 28, ovr: 89, pot: 89 },
    ],
  },
  {
    key: 'bayern',
    name: 'Bayern Munich',
    countryCode: 'GER',
    league: 'Bundesliga • Alemanha (Jogável)',
    currency: '€',
    players: [
      { pos: 'ATA', name: 'Harry Kane', age: 33, ovr: 90, pot: 90 },
      { pos: 'MEI', name: 'Jamal Musiala', age: 23, ovr: 89, pot: 94 },
      { pos: 'VOL', name: 'Joshua Kimmich', age: 31, ovr: 88, pot: 88 },
      { pos: 'PD', name: 'Michael Olise', age: 25, ovr: 87, pot: 91 },
    ],
  },
  {
    key: 'river',
    name: 'River Plate',
    countryCode: 'ARG',
    league: 'Liga Profesional • Argentina (Jogável)',
    currency: '€',
    players: [
      { pos: 'MEI', name: 'Franco Mastantuono', age: 19, ovr: 78, pot: 89 },
      { pos: 'ZAG', name: 'Paulo Díaz', age: 32, ovr: 78, pot: 78 },
      { pos: 'MC', name: 'Kevin Castaño', age: 26, ovr: 77, pot: 81 },
      { pos: 'ATA', name: 'Miguel Borja', age: 33, ovr: 77, pot: 77 },
    ],
  },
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

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight
      setScrollPct(h > 0 ? Math.min(100, Math.round((window.scrollY / h) * 100)) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const activeClub = SHOWCASE_CLUBS.find((c) => c.key === activeClubKey) || SHOWCASE_CLUBS[0]

  return (
    <div className="flex flex-col min-h-screen bg-[#070B14] text-foreground selection:bg-primary/30 overflow-x-hidden">
      {/* Barra de Progresso Tática no Scroll */}
      <div className="fixed top-0 left-0 right-0 h-0.5 z-[60] bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 via-primary to-amber-400 transition-all duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Header Cinematográfico */}
      <header className="px-6 h-20 flex items-center border-b border-white/10 bg-[#070B14]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto max-w-6xl flex items-center justify-between gap-4">
          <Link className="flex items-center gap-3 group" href="/">
            <img
              src="/logo.png"
              alt="Onze Manager"
              className="h-11 w-11 rounded-xl shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105"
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

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#ato-tatica" className="hover:text-white transition-colors">
              Ato I • Tática
            </a>
            <a href="#ato-universo" className="hover:text-white transition-colors">
              Ato II • Base Real
            </a>
            <a href="#ato-pressao" className="hover:text-white transition-colors">
              Ato III • Pressão
            </a>
            <a href="#ato-desafios" className="hover:text-white transition-colors">
              Desafios
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <Link href="/saves">
              <Button variant="ghost" className="hidden sm:inline-flex text-sm text-slate-200">
                {t('home.careers')}
              </Button>
            </Link>
            <Link href="/saves/new">
              <Button className="font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/30 gap-1">
                {t('home.ctaEnter')}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* HERO 3D FULL-SCREEN */}
        <section className="relative min-h-[88vh] flex items-center justify-center overflow-hidden border-b border-white/10">
          {/* Canvas 3D Interativo em Tempo Real */}
          <div className="absolute inset-0 z-0 opacity-90">
            <TacticalPitch3DCanvas />
          </div>
          {/* Vinheta cinematográfica para leitura perfeita */}
          <div className="absolute inset-0 z-[1] bg-gradient-to-b from-[#070B14]/75 via-[#070B14]/45 to-[#070B14] pointer-events-none" />

          <div className="container relative z-10 mx-auto max-w-5xl px-6 py-16 text-center space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 backdrop-blur-md px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              {t('home.badge')}
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.03] text-white drop-shadow-2xl">
              {t('home.title1')}
              <br />
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                {t('home.title2')}
              </span>
            </h1>

            <p className="max-w-2xl mx-auto text-base sm:text-xl text-slate-300 leading-relaxed">
              {t('home.subtitle')}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link href="/saves/new">
                <Button
                  size="lg"
                  className="h-14 px-10 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-2xl shadow-emerald-500/35 group"
                >
                  {t('home.ctaStart')}
                  <ChevronRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>
              <Link href="/saves">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 px-8 text-base border-white/20 bg-white/5 hover:bg-white/10 text-white backdrop-blur-md"
                >
                  {t('home.ctaContinue')}
                </Button>
              </Link>
            </div>

            <div className="pt-8 flex flex-col items-center gap-2 text-xs text-slate-400">
              <span>{t('home.freeNote')}</span>
              <a href="#ato-tatica" className="animate-bounce text-emerald-400 mt-1" aria-label="Rolar para história">
                <ChevronDown className="h-5 w-5" />
              </a>
            </div>
          </div>
        </section>

        {/* ATO I — A MENTE TÁTICA */}
        <section id="ato-tatica" className="py-24 border-b border-white/5 relative">
          <div className="container mx-auto max-w-6xl px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div className="max-w-2xl">
                <div className="text-xs font-black uppercase tracking-[0.25em] text-emerald-400 mb-2">
                  Ato I — A Mente Tática
                </div>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                  Cada decisão na prancheta muda o destino da partida
                </h2>
              </div>
              <p className="text-slate-400 max-w-sm text-sm">
                Da formação inicial à substituição no intervalo — nenhum resultado é sorteio.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Shield,
                  badge: 'PRANCHETA INTERATIVA',
                  title: 'Táticas Livres & Entrosamento',
                  desc: 'Arraste qualquer jogador livremente no campo para alterar o estilo de jogo em tempo real, com mentalidade, pressão e linha defensiva.',
                },
                {
                  icon: Activity,
                  badge: 'CAMPO 2D AO VIVO',
                  title: 'Dia de Jogo Minuto a Minuto',
                  desc: 'Acompanhe os 22 jogadores e a bola ao vivo no campo 2D, pause no intervalo para dar palestra, troque a tática e faça substituições reais.',
                },
                {
                  icon: UserCheck,
                  badge: '283+ TÉCNICOS REAIS',
                  title: 'Jogue com o Técnico Real ou Crie o Seu',
                  desc: 'Assuma o comando com o treinador real do clube na temporada 2026 ou crie seu próprio manager com foto e estilo tático exclusivo.',
                },
                {
                  icon: SearchCheck,
                  badge: 'MERCADO REALISTA',
                  title: 'Olheiro 2 Dias, Sala CEO & Lei Bosman',
                  desc: 'Envie seu olheiro por 2 dias para descobrir valores ocultos, negocie ao vivo com medidor de confiança e assine pré-contratos grátis (€ 0).',
                },
                {
                  icon: CalendarCheck2,
                  badge: 'REGRAS OFICIAIS',
                  title: 'Sorteios Automáticos & Zonas Reais',
                  desc: 'Estaduais, Copa do Brasil, Pré-Libertadores, Champions e Super Mundial sorteados nas datas reais das federações com tabelas oficiais.',
                },
                {
                  icon: Star,
                  badge: 'COMISSÃO TÉCNICA 5★',
                  title: 'Evolução Além do Potencial',
                  desc: 'Comissão fraca trava o crescimento; comissão 5★ faz suas joias atingirem e até ultrapassarem o potencial inicial ao longo das temporadas.',
                },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <div
                    key={card.title}
                    className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-7 space-y-4 hover:border-emerald-500/40 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-emerald-400" />
                      </div>
                      <span className="text-[10px] font-bold tracking-widest text-emerald-300/80">
                        {card.badge}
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

        {/* ATO II — O UNIVERSO REAL (PREVIEW INTERATIVO) */}
        <section id="ato-universo" className="py-24 border-b border-white/5 bg-white/[0.015]">
          <div className="container mx-auto max-w-6xl px-6 space-y-12">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { val: '756', label: 'Clubes no Universo Global' },
                { val: '16 + 24', label: 'Países Jogáveis + Continentais' },
                { val: '16.800+', label: 'Jogadores Reais (Transfermarkt)' },
                { val: '99', label: 'Ligas, Estaduais & Copas Oficiais' },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-white/10 bg-[#0B1120] p-6 text-center"
                >
                  <div className="text-3xl sm:text-4xl font-black text-emerald-400">{m.val}</div>
                  <div className="text-xs text-slate-400 mt-1.5 font-medium">{m.label}</div>
                </div>
              ))}
            </div>

            {/* Faixa dos 16 Países Jogáveis + 24 Continentais */}
            <div className="rounded-2xl border border-white/10 bg-[#0B1120]/80 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300">
                    16 Países Totalmente Jogáveis
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  + 24 nações extras da UEFA, CONMEBOL e FIFA presentes nas copas continentais
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {PLAYABLE_NATIONS.map((n) => (
                  <Link
                    key={n.code}
                    href="/saves/new"
                    className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 hover:border-emerald-500/40 hover:bg-emerald-500/5 transition-all"
                  >
                    <CountryFlag code={n.code} className="w-5 h-3.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white truncate group-hover:text-emerald-300">
                        {n.name}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">{n.leagues}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 space-y-5">
                <div className="text-xs font-black uppercase tracking-[0.25em] text-emerald-400">
                  Ato II — Base Real Verificada 2026
                </div>
                <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  Explore elencos reais antes mesmo de assinar contrato
                </h2>
                <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                  Jogue em 16 países com 1ª e 2ª divisões completas (até 5 divisões na Espanha e
                  Inglaterra, 4 no Brasil + 27 Estaduais), além de 52 clubes continentais da
                  CONMEBOL, UEFA e FIFA integrados em um mercado multi-moeda (R$, € e £).
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {SHOWCASE_CLUBS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setActiveClubKey(c.key)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-2 ${
                        activeClubKey === c.key
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:border-emerald-500/40'
                      }`}
                    >
                      <CountryFlag code={c.countryCode} className="w-4 h-3 shrink-0" />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-emerald-500/25 bg-[#0B1120] p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest name={activeClub.name} size={38} />
                      <div className="min-w-0">
                        <div className="font-black text-lg text-white truncate">{activeClub.name}</div>
                        <div className="text-xs text-slate-400 truncate">{activeClub.league}</div>
                      </div>
                    </div>
                    <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                      Base Real • Moeda {activeClub.currency}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {activeClub.players.map((p) => (
                      <div
                        key={p.name}
                        className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="w-11 justify-center font-black text-emerald-400 border-emerald-500/30">
                            {p.pos}
                          </Badge>
                          <div>
                            <div className="font-bold text-white">{p.name}</div>
                            <div className="text-[11px] text-slate-400">{p.age} anos • 42 atributos</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-400">Pot. {p.pot}</span>
                          <span className="font-black text-lg text-emerald-400">{p.ovr}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ATO III — PRESSÃO DE VERDADE */}
        <section id="ato-pressao" className="py-24 border-b border-white/5">
          <div className="container mx-auto max-w-6xl px-6">
            <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
              <div className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">
                Ato III — Pressão Real de Vestiário e Diretoria
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Gerenciar um clube vai muito além dos 90 minutos
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Crown,
                  color: 'text-amber-400',
                  title: 'Super Mundial da FIFA',
                  desc: 'Dispute a Copa Intercontinental anual e o Super Mundial de Clubes da FIFA valendo € 40M e a maior taça da história.',
                },
                {
                  icon: Landmark,
                  color: 'text-rose-400',
                  title: 'Onze Capital Bank & Transfer Ban',
                  desc: 'Peça aporte bancário se precisar, mas se atrasar: 3m Transfer Ban, 6m Ban Total, 9m -6 pts e 12m rebaixamento administrativo.',
                },
                {
                  icon: AlertTriangle,
                  color: 'text-orange-400',
                  title: 'Salários & Justiça Desportiva',
                  desc: 'Folha salarial mensal real. Com 3 meses de salários atrasados, atletas acionam a Justiça e saem de graça!',
                },
                {
                  icon: Smartphone,
                  color: 'text-emerald-400',
                  title: 'Celular do Treinador & Clássicos',
                  desc: 'Receba propostas reais de clubes e ofertas por jogadores no seu celular, viva o Derby Day e a Cerimônia da Bola de Ouro todo dia 03/01.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-white/10 bg-[#0B1120] p-6 space-y-3"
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

        {/* ATO IV — MODOS DE DESAFIO (v10.0) & CONVITE FINAL */}
        <section id="ato-desafios" className="py-24 relative overflow-hidden">
          <div className="container mx-auto max-w-6xl px-6 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs font-black uppercase tracking-[0.25em] text-emerald-400">
                Ato IV — Escolha o Seu Destino (v10.0)
              </div>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                O vestiário está esperando
              </h2>
              <p className="text-slate-400 text-sm sm:text-base">
                Escolha um desafio pronto ou crie sua carreira livre em qualquer um dos 704 clubes jogáveis em 16 países.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CHALLENGES.map((ch) => (
                <Link
                  key={ch.slug}
                  href={`/saves/new?challenge=${ch.slug}`}
                  className="group rounded-2xl border border-white/10 bg-[#0B1120] p-5 flex flex-col justify-between gap-4 hover:border-emerald-400/50 hover:-translate-y-1 transition-all"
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

            <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/70 via-[#0B1120] to-amber-950/30 p-8 sm:p-12 text-center space-y-5">
              <Globe2 className="h-10 w-10 text-emerald-400 mx-auto" />
              <h3 className="text-2xl sm:text-4xl font-black text-white">
                Pronto para escrever a sua história no futebol mundial?
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <Link href="/saves/new">
                  <Button
                    size="lg"
                    className="h-13 px-10 text-base font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl shadow-emerald-500/30"
                  >
                    Começar Carreira Agora
                  </Button>
                </Link>
                <Link href="/saves">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-13 px-8 text-base border-white/20 text-white hover:bg-white/10"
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
        <div className="container mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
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
            <a href="#ato-desafios" className="hover:text-white transition-colors">
              Desafios 10.0
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
