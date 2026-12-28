'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, Inbox, X } from 'lucide-react'
import { respondOffer } from './actions'
import { formatCurrencyEUR, formatDateBR } from '@/lib/formatters'

interface Offer {
  id: string
  offer_amount: number
  offer_date: string
  players: { first_name: string; last_name: string; position: string; overall: number }
  buyer_club: { name: string }
}

export function IncomingOffers({ saveId, offers }: { saveId: string; offers: Offer[] }) {
  const [busyId, setBusyId] = useState<string | null>(null)

  if (!offers || offers.length === 0) return null

  const handleRespond = async (offerId: string, accept: boolean) => {
    setBusyId(offerId)
    const res = await respondOffer(saveId, offerId, accept)
    setBusyId(null)
    if (res?.error) alert(res.error)
  }

  return (
    <Card className="bg-primary/5 border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Inbox className="h-5 w-5 text-primary" />
          Propostas Recebidas ({offers.length})
        </CardTitle>
        <CardDescription>Clubes interessados em contratar jogadores do seu elenco</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background/60"
          >
            <div className="space-y-0.5 text-sm">
              <div className="font-bold flex items-center gap-2">
                <Badge variant="outline">{offer.players.position}</Badge>
                {offer.players.first_name} {offer.players.last_name}
                <span className="text-xs text-muted-foreground">(OVR {offer.players.overall})</span>
              </div>
              <div className="text-xs text-muted-foreground">
                Oferta de <span className="text-foreground font-semibold">{offer.buyer_club?.name}</span> em{' '}
                {formatDateBR(offer.offer_date)} •{' '}
                <span className="text-primary font-bold">{formatCurrencyEUR(offer.offer_amount)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === offer.id}
                onClick={() => handleRespond(offer.id, false)}
                className="gap-1"
              >
                <X className="h-3.5 w-3.5" /> Recusar
              </Button>
              <Button
                size="sm"
                disabled={busyId === offer.id}
                onClick={() => handleRespond(offer.id, true)}
                className="gap-1"
              >
                <Check className="h-3.5 w-3.5" /> Aceitar
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
