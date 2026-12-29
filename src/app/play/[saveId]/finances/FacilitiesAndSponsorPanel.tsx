'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Award, Building2, Dumbbell, GraduationCap, HeartPulse, Sparkles, Tv } from 'lucide-react'
import { formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { claimTvRightsAction, expandStadiumAction, signSponsorAction, upgradeFacilityAction } from './actions'
import { getAnnualTvRightsEur } from '@/lib/constants/squadRules'

interface Props {
  saveId: string
  currency: CurrencyCode
  countryCode?: string
  leagueTier?: number
  stadiumCapacity?: number
  stadiumName?: string
  tvClaimedThisSeason?: boolean
  clubReputation: number
  currentSeason: number
  trainingLevel: number
  youthLevel: number
  medicalLevel: number
  sponsorName: string | null
  sponsorAnnualEur: number
  sponsorSeason: number | null
}

export function FacilitiesAndSponsorPanel({
  saveId,
  currency,
  countryCode = 'BRA',
  leagueTier = 1,
  stadiumCapacity = 25000,
  stadiumName = 'Estádio',
  tvClaimedThisSeason = false,
  clubReputation,
  currentSeason,
  trainingLevel,
  youthLevel,
  medicalLevel,
  sponsorName,
  sponsorAnnualEur,
  sponsorSeason,
}: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const facilities = [
    {
      key: 'TRAINING' as const,
      title: 'Centro de Treinamento',
      desc: 'Acelera a evolução dos 42 atributos do elenco',
      level: trainingLevel,
      icon: Dumbbell,
    },
    {
      key: 'YOUTH' as const,
      title: 'Academia de Base',
      desc: 'Aumenta o potencial das fornadas Sub-20',
      level: youthLevel,
      icon: GraduationCap,
    },
    {
      key: 'MEDICAL' as const,
      title: 'Departamento Médico',
      desc: 'Acelera recuperação física e reduz lesões',
      level: medicalLevel,
      icon: HeartPulse,
    },
  ]

  const baseSponsor = Math.max(1000000, Math.round(((clubReputation || 65) * 90000) / 100000) * 100000)
  const sponsorOffers = [
    {
      name: 'Apex Global Airlines',
      tag: 'Máximo em Caixa',
      amount: Math.round(baseSponsor * 1.15),
      desc: 'Maior injeção imediata para investir em reforços nesta temporada.',
    },
    {
      name: 'Onze Sports Tech',
      tag: 'Parceiro Oficial',
      amount: baseSponsor,
      desc: 'Acordo equilibrado com foco em longo prazo e visibilidade internacional.',
    },
    {
      name: 'Vanguard Bank',
      tag: 'Estabilidade',
      amount: Math.round(baseSponsor * 0.92),
      desc: 'Contrato seguro com repasse integral à vista no caixa do clube.',
    },
  ]

  const handleUpgrade = async (facility: 'TRAINING' | 'YOUTH' | 'MEDICAL') => {
    setBusy(facility)
    setMsg(null)
    const res = await upgradeFacilityAction(saveId, facility)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(`Instalação evoluída para o Nível ${res.newLevel}!`)
      router.refresh()
    }
  }

  const handleSignSponsor = async (name: string, amount: number) => {
    setBusy(name)
    setMsg(null)
    const res = await signSponsorAction(saveId, name, amount)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(`Patrocinador Master ${name} assinado! Valor creditado em caixa.`)
      router.refresh()
    }
  }

  const alreadySigned = sponsorSeason === currentSeason
  const annualTvEur = getAnnualTvRightsEur(countryCode, leagueTier, clubReputation)
  const stadiumExpandCost = Math.max(4_000_000, Math.round((stadiumCapacity / 1000) * 280_000 / 100_000) * 100_000)

  const handleClaimTv = async () => {
    setBusy('TV')
    setMsg(null)
    const res = await claimTvRightsAction(saveId, annualTvEur)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(`Cota de Direitos de TV (${formatMoneyFromEUR(annualTvEur, currency)}) creditada em caixa!`)
      router.refresh()
    }
  }

  const handleExpandStadium = async () => {
    setBusy('STADIUM')
    setMsg(null)
    const res = await expandStadiumAction(saveId)
    setBusy(null)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(`Obra concluída! ${stadiumName} ampliado para ${res.newCapacity?.toLocaleString('pt-BR')} lugares.`)
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-lg bg-primary/15 border border-primary/30 text-sm font-medium text-primary">
          {msg}
        </div>
      )}

      {/* Direitos de Transmissão (TV) + Expansão do Estádio */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Tv className="h-5 w-5 text-sky-400" />
              Direitos de Transmissão (TV) — {currentSeason}
            </CardTitle>
            <CardDescription className="text-xs">
              Cota oficial da {leagueTier}ª Divisão proporcional à audiência e reputação do clube
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-2xl font-black text-sky-400">
                {formatMoneyFromEUR(annualTvEur, currency)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {tvClaimedThisSeason ? 'Cota já recebida nesta temporada' : 'Disponível para resgate anual'}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={tvClaimedThisSeason || busy === 'TV'}
              onClick={handleClaimTv}
              className="font-bold shrink-0"
            >
              {tvClaimedThisSeason ? 'Recebido ✓' : busy === 'TV' ? 'Recebendo...' : 'Receber Cota TV'}
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-card/40 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-5 w-5 text-emerald-400" />
              Ampliação de Estádio ({stadiumName})
            </CardTitle>
            <CardDescription className="text-xs">
              Capacidade atual: <strong>{stadiumCapacity.toLocaleString('pt-BR')}</strong> lugares (máx. 100.000)
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xl font-black text-emerald-400">+5.000 lugares</div>
              <div className="text-[11px] text-muted-foreground">
                Custo da obra: {formatMoneyFromEUR(stadiumExpandCost, currency)}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={stadiumCapacity >= 100000 || busy === 'STADIUM'}
              onClick={handleExpandStadium}
              className="font-bold shrink-0"
            >
              {stadiumCapacity >= 100000
                ? 'Capacidade Máxima'
                : busy === 'STADIUM'
                ? 'Ampliando...'
                : 'Ampliar Arena'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Infraestrutura */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Infraestrutura do Clube
          </CardTitle>
          <CardDescription>
            Modernize o CT, a Base e o Departamento Médico (Níveis 1 a 5)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {facilities.map((f) => {
            const Icon = f.icon
            const cost = f.level * 2500000
            const isMax = f.level >= 5
            return (
              <div
                key={f.key}
                className="p-4 rounded-xl border border-border bg-background/40 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-primary" />
                    <Badge variant="secondary" className="font-bold">
                      Nível {f.level}/5
                    </Badge>
                  </div>
                  <div className="font-bold text-sm">{f.title}</div>
                  <p className="text-xs text-muted-foreground">{f.desc}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isMax ? 'outline' : 'default'}
                  disabled={isMax || busy === f.key}
                  onClick={() => handleUpgrade(f.key)}
                  className="w-full font-bold text-xs"
                >
                  {isMax
                    ? 'Nível Máximo'
                    : busy === f.key
                    ? 'Construindo...'
                    : `Evoluir (${formatMoneyFromEUR(cost, currency)})`}
                </Button>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Patrocinador Master */}
      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" />
            Patrocinador Master — Temporada {currentSeason}
          </CardTitle>
          <CardDescription>
            {alreadySigned
              ? `Contrato vigente: ${sponsorName} (${formatMoneyFromEUR(sponsorAnnualEur, currency)} creditados)`
              : 'Escolha o patrocinador principal da camisa para receber o aporte da temporada.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {alreadySigned ? (
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
                  Patrocinador Ativo ({currentSeason})
                </div>
                <div className="text-lg font-black">{sponsorName}</div>
              </div>
              <Badge variant="outline" className="text-sm font-bold border-emerald-500/40 text-emerald-400">
                {formatMoneyFromEUR(sponsorAnnualEur, currency)}
              </Badge>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {sponsorOffers.map((s) => (
                <div
                  key={s.name}
                  className="p-4 rounded-xl border border-border bg-background/40 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      {s.tag}
                    </Badge>
                    <div className="font-bold text-base">{s.name}</div>
                    <div className="text-lg font-black text-primary">
                      {formatMoneyFromEUR(s.amount, currency)}
                    </div>
                    <p className="text-xs text-muted-foreground">{s.desc}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => handleSignSponsor(s.name, s.amount)}
                    className="w-full font-bold"
                  >
                    {busy === s.name ? 'Assinando...' : 'Assinar Contrato'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
