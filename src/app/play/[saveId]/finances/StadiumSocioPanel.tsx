'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Megaphone, Ticket, Users } from 'lucide-react'
import { formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { launchSocioCampaignAction, updateTicketPolicyAction } from './actions'

export function StadiumSocioPanel({
  saveId,
  currency,
  currentSeason,
  ticketTier,
  socioMembers,
  lastSocioCampaignSeason,
}: {
  saveId: string
  currency: CurrencyCode
  currentSeason: number
  ticketTier: 'POPULAR' | 'STANDARD' | 'PREMIUM'
  socioMembers: number
  lastSocioCampaignSeason: number | null
}) {
  const router = useRouter()
  const [tier, setTier] = useState(ticketTier)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const handleTier = async (next: 'POPULAR' | 'STANDARD' | 'PREMIUM') => {
    setBusy(true)
    setMsg(null)
    const res = await updateTicketPolicyAction(saveId, next)
    setBusy(false)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setTier(next)
      setMsg('Política de ingressos atualizada! A torcida já reagiu.')
      router.refresh()
    }
  }

  const handleCampaign = async () => {
    setBusy(true)
    setMsg(null)
    const res = await launchSocioCampaignAction(saveId)
    setBusy(false)
    if (res?.error) setMsg(`Erro: ${res.error}`)
    else {
      setMsg(
        `Campanha concluída! +${res.newMembers?.toLocaleString('pt-BR')} novos sócios e lucro líquido de ${formatMoneyFromEUR(res.netRevenue || 0, currency)}.`
      )
      router.refresh()
    }
  }

  const campaignDone = lastSocioCampaignSeason === currentSeason

  return (
    <Card className="bg-card/40 border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" />
          Bilheteria & Programa Sócio-Torcedor
        </CardTitle>
        <CardDescription>
          Gerencie o preço dos ingressos e expanda a base de sócios-torcedores do clube
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {msg && (
          <div className="p-3 rounded-lg bg-primary/15 border border-primary/30 text-sm font-medium text-primary">
            {msg}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {/* Política de Ingressos */}
          <div className="p-4 rounded-xl border border-border bg-background/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Preço dos Ingressos</span>
              <Badge variant="outline">
                {tier === 'POPULAR' ? 'Popular' : tier === 'PREMIUM' ? 'Premium' : 'Padrão'}
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'POPULAR' as const, label: 'Popular', sub: '+Lotação / +Torcida' },
                { key: 'STANDARD' as const, label: 'Padrão', sub: 'Equilibrado' },
                { key: 'PREMIUM' as const, label: 'Premium', sub: '+Receita / -Torcida' },
              ].map((opt) => (
                <Button
                  key={opt.key}
                  type="button"
                  size="sm"
                  variant={tier === opt.key ? 'default' : 'outline'}
                  disabled={busy}
                  onClick={() => handleTier(opt.key)}
                  className="h-auto py-2 flex flex-col items-center text-center"
                >
                  <span className="text-xs font-bold">{opt.label}</span>
                  <span className="text-[9px] opacity-80">{opt.sub}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* Sócio-Torcedor */}
          <div className="p-4 rounded-xl border border-border bg-background/40 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground font-semibold">Sócio-Torcedores Ativos</div>
                <div className="text-2xl font-black text-primary flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  {socioMembers.toLocaleString('pt-BR')}
                </div>
              </div>
              <Badge variant="secondary" className="text-xs">
                Est. {formatMoneyFromEUR(socioMembers * 15, currency)}/mês
              </Badge>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={busy || campaignDone}
              onClick={handleCampaign}
              className="w-full font-bold gap-1.5"
            >
              <Megaphone className="h-4 w-4" />
              {campaignDone
                ? `Campanha ${currentSeason} já realizada`
                : `Lançar Campanha Sócio-Torcedor (${formatMoneyFromEUR(300000, currency)})`}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
