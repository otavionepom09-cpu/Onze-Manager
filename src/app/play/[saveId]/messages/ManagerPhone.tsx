'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  ArrowRight,
  Battery,
  Briefcase,
  Building2,
  Handshake,
  MessageCircle,
  Newspaper,
  Signal,
  Smartphone,
  Wifi,
} from 'lucide-react'
import {
  formatDateBR,
  getDualCurrencyDisplay,
  type CurrencyCode,
} from '@/lib/formatters'

export interface PhoneMessage {
  id: string
  channel: 'PLAYER_OFFER' | 'JOB' | 'BOARD' | 'NEWS'
  sender: string
  senderRole: string
  date: string
  title: string
  body: string
  offerAmountEur?: number
  offerCurrency?: CurrencyCode
  actionHref?: string
  actionLabel?: string
  urgent?: boolean
}

export function ManagerPhone({
  saveId,
  managerName,
  clubName,
  currentDate,
  userCurrency,
  messages,
}: {
  saveId: string
  managerName: string
  clubName: string
  currentDate: string
  userCurrency: CurrencyCode
  messages: PhoneMessage[]
}) {
  const [filter, setFilter] = useState<'ALL' | 'PLAYER_OFFER' | 'JOB' | 'BOARD' | 'NEWS'>('ALL')

  const filtered = messages.filter((m) => filter === 'ALL' || m.channel === filter)
  const offerCount = messages.filter((m) => m.channel === 'PLAYER_OFFER').length
  const jobCount = messages.filter((m) => m.channel === 'JOB').length
  const boardCount = messages.filter((m) => m.channel === 'BOARD').length

  const channelIcon = (ch: PhoneMessage['channel']) => {
    if (ch === 'PLAYER_OFFER') return <Handshake className="h-4 w-4 text-emerald-400" />
    if (ch === 'JOB') return <Briefcase className="h-4 w-4 text-amber-400" />
    if (ch === 'BOARD') return <Building2 className="h-4 w-4 text-sky-400" />
    return <Newspaper className="h-4 w-4 text-muted-foreground" />
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Smartphone className="h-7 w-7 text-primary" />
            Celular do Treinador
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Central rápida de propostas pelos seus jogadores, respostas do mercado de técnicos e recados da diretoria.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/play/${saveId}/market`}>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Handshake className="h-3.5 w-3.5" /> Mercado
            </Button>
          </Link>
          <Link href={`/play/${saveId}/jobs`}>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <Briefcase className="h-3.5 w-3.5" /> Propostas de Emprego
            </Button>
          </Link>
        </div>
      </div>

      {/* Moldura estilo Smartphone Executivo */}
      <Card className="border-white/15 bg-gradient-to-b from-[#0f172a] via-[#0b1120] to-[#070b14] shadow-2xl overflow-hidden rounded-3xl">
        {/* Status Bar do Celular */}
        <div className="px-5 py-2.5 bg-black/50 border-b border-white/10 flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <span>OnzeOS</span>
            <span className="text-muted-foreground font-normal">• {formatDateBR(currentDate)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-primary font-semibold">{managerName} ({clubName})</span>
            <Signal className="h-3.5 w-3.5" />
            <Wifi className="h-3.5 w-3.5" />
            <Battery className="h-4 w-4 text-emerald-400" />
          </div>
        </div>

        {/* Filtros de Conversa */}
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap gap-2 bg-black/25">
          {[
            { id: 'ALL', label: `Todas (${messages.length})` },
            { id: 'PLAYER_OFFER', label: `Propostas Jogadores (${offerCount})` },
            { id: 'JOB', label: `Emprego (${jobCount})` },
            { id: 'BOARD', label: `Diretoria (${boardCount})` },
            { id: 'NEWS', label: 'Imprensa' },
          ].map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={filter === tab.id ? 'default' : 'outline'}
              onClick={() => setFilter(tab.id as any)}
              className="h-8 text-xs font-semibold"
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {/* Feed de Mensagens */}
        <CardContent className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-muted-foreground">
              <MessageCircle className="h-8 w-8 mx-auto opacity-40" />
              <div className="text-sm font-medium">Nenhuma mensagem nesta caixa ainda.</div>
              <p className="text-xs">
                Avance os dias da temporada para receber propostas por jogadores, contatos de clubes e recados da diretoria.
              </p>
            </div>
          ) : (
            filtered.map((msg) => {
              const money =
                msg.offerAmountEur && msg.offerCurrency
                  ? getDualCurrencyDisplay(msg.offerAmountEur, msg.offerCurrency, userCurrency)
                  : null

              return (
                <div
                  key={msg.id}
                  className={`p-4 rounded-2xl border transition-all space-y-2 ${
                    msg.urgent
                      ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-background/80 border border-white/10 flex items-center justify-center shrink-0">
                        {channelIcon(msg.channel)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-foreground truncate">{msg.sender}</span>
                          <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                            {msg.senderRole}
                          </Badge>
                          {msg.urgent && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px] py-0">
                              Novo
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{formatDateBR(msg.date)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="pl-11 space-y-2">
                    <div className="font-bold text-sm text-foreground">{msg.title}</div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{msg.body}</p>

                    {money && (
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs">
                        <span className="font-black text-emerald-300">{money.primary}</span>
                        {money.converted && (
                          <span className="text-muted-foreground">(≈ {money.converted})</span>
                        )}
                      </div>
                    )}

                    {msg.actionHref && msg.actionLabel && (
                      <div className="pt-1">
                        <Link href={msg.actionHref}>
                          <Button size="sm" variant="secondary" className="h-8 text-xs font-bold gap-1.5">
                            {msg.actionLabel}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
