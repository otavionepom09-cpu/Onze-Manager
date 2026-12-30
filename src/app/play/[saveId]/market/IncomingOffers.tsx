'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, Inbox, X } from 'lucide-react'
import { respondOffer } from './actions'
import {
  formatDateBR,
  getClubCurrency,
  getDualCurrencyDisplay,
  type CurrencyCode,
} from '@/lib/formatters'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { getLocalizedPosition } from '@/lib/i18n/positions'
import { useToast } from '@/components/ui/ToastProvider'

interface CountryInfo {
  code?: string | null
  name?: string | null
}

interface Offer {
  id: string
  offer_amount: number
  offer_date: string
  players: { first_name: string; last_name: string; position: string; overall: number }
  buyer_club: { name: string; countries?: CountryInfo | CountryInfo[] | null }
}

function unwrapCountry(c?: CountryInfo | CountryInfo[] | null): CountryInfo | null {
  if (!c) return null
  return Array.isArray(c) ? c[0] || null : c
}

export function IncomingOffers({
  saveId,
  offers,
  userCurrency = 'EUR',
}: {
  saveId: string
  offers: Offer[]
  userCurrency?: CurrencyCode
}) {
  const { locale } = useLocale()
  const router = useRouter()
  const toast = useToast()
  const [busyId, setBusyId] = useState<string | null>(null)

  if (!offers || offers.length === 0) return null

  const handleRespond = async (offerId: string, accept: boolean) => {
    setBusyId(offerId)
    const res = await respondOffer(saveId, offerId, accept)
    setBusyId(null)
    if (res?.error) {
      toast.error(res.error, 'Erro na proposta')
    } else {
      toast.success(accept ? 'Proposta aceita! Transferência concluída.' : 'Proposta recusada.', 'Mercado')
      router.refresh()
    }
  }

  return (
    <Card className="bg-primary/5 border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Inbox className="h-5 w-5 text-primary" />
          Propostas Recebidas ({offers.length})
        </CardTitle>
        <CardDescription>
          Clubes interessados em contratar jogadores do seu elenco
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {offers.map((offer) => {
          const buyerCountry = unwrapCountry(offer.buyer_club?.countries)
          const buyerCurrency = getClubCurrency(buyerCountry?.code)
          const money = getDualCurrencyDisplay(offer.offer_amount, buyerCurrency, userCurrency)

          return (
            <div
              key={offer.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background/60"
            >
              <div className="space-y-0.5 text-sm">
                <div className="font-bold flex items-center gap-2 flex-wrap">
                  <Badge variant="outline">{getLocalizedPosition(offer.players.position, locale)}</Badge>
                  {offer.players.first_name} {offer.players.last_name}
                  <span className="text-xs text-muted-foreground">(OVR {offer.players.overall})</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Oferta de{' '}
                  <span className="text-foreground font-semibold">{offer.buyer_club?.name}</span>
                  {buyerCountry?.name ? ` (${buyerCountry.name})` : ''} em{' '}
                  {formatDateBR(offer.offer_date)}
                </div>
                <div className="pt-0.5">
                  <span className="text-primary font-bold text-sm">{money.primary}</span>
                  {money.converted && (
                    <div className="text-[11px] text-muted-foreground">
                      ≈ {money.converted} (conversão automática)
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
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
          )
        })}
      </CardContent>
    </Card>
  )
}
