import { getCachedClientAndUser } from '@/lib/supabase/session'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Building2, Landmark, Users, Wallet } from 'lucide-react'
import { formatDateBR, formatMoneyFromEUR, getClubCurrency, EUR_TO_BRL_RATE } from '@/lib/formatters'
import { FinancesChart } from './FinancesChart'
import { FacilitiesAndSponsorPanel } from './FacilitiesAndSponsorPanel'
import { BankLoanPanel, type BankLoanRow } from './BankLoanPanel'
import { StadiumSocioPanel } from './StadiumSocioPanel'
import { payOverdueWagesAction } from './actions'
import { Button } from '@/components/ui/button'

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] || null : val
}

export default async function FinancesPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const { supabase, user } = await getCachedClientAndUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, current_season, managers!inner(club_id, clubs(countries(code), league:competitions!default_competition_id(tier)))')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const manager: any = save.managers[0]
  const userClubId = manager.club_id
  const clubMeta: any = unwrapOne(manager.clubs)
  const userCountryCode = unwrapOne(clubMeta?.countries)?.code || 'BRA'
  const userLeagueTier = Number(unwrapOne(clubMeta?.league)?.tier || 1)
  const userCurrency = getClubCurrency(userCountryCode)

  const [{ data: clubState }, { data: squadWages }, { data: ledger }, { data: bankLoans }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('*, clubs(name, reputation, stadium_name)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .single(),
    supabase
      .from('save_players')
      .select('players(wage)')
      .eq('save_id', saveId)
      .eq('club_id', userClubId),
    supabase
      .from('save_finances_ledger')
      .select('*')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .order('entry_date', { ascending: false })
      .limit(30),
    supabase
      .from('save_bank_loans')
      .select('*')
      .eq('save_id', saveId)
      .eq('club_id', userClubId)
      .order('created_at', { ascending: false }),
  ])

  const balance = Number(clubState?.finance_balance || 0)
  const capacity = clubState?.stadium_capacity || 10000
  const unpaidWageMonths = Number((clubState as any)?.unpaid_wage_months || 0)
  const monthlyWageBill = (squadWages || []).reduce(
    (acc: number, row: any) => acc + Number(row.players?.wage || 0),
    0
  )

  return (
    <main className="flex-1 overflow-auto flex flex-col p-4 md:p-6 space-y-6">
      {unpaidWageMonths > 0 && (
        <div className="p-4 rounded-xl border border-destructive/50 bg-destructive/15 text-destructive flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-black text-sm">
              SALÁRIOS ATRASADOS: {unpaidWageMonths} MÊS(ES) EM ABERTO ({formatMoneyFromEUR(monthlyWageBill * unpaidWageMonths, userCurrency)})
            </div>
            <p className="text-xs mt-0.5">
              Com 3 meses de atraso, atletas podem acionar a Justiça Desportiva e sair de graça do clube!
            </p>
          </div>
          <form action={payOverdueWagesAction.bind(null, saveId)}>
            <Button type="submit" size="sm" variant="destructive" className="font-bold">
              Quitar Salários Atrasados
            </Button>
          </form>
        </div>
      )}
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Landmark className="h-7 w-7 text-primary" />
          Finanças do Clube
        </h2>
        <p className="text-muted-foreground mt-1">
          Acompanhe saldo em caixa, folha salarial e movimentações da carreira.
          {userCurrency === 'BRL' && (
            <span className="ml-2 text-xs text-primary">
              Moeda: Real (BRL) • Câmbio: € 1 = R$ {EUR_TO_BRL_RATE.toFixed(2).replace('.', ',')}
            </span>
          )}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">Saldo em Caixa</CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-primary">{formatMoneyFromEUR(balance, userCurrency)}</div>
            <p className="text-xs text-muted-foreground mt-1">Disponível para transferências e obras</p>
          </CardContent>
        </Card>

        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">Folha Salarial Mensal</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{formatMoneyFromEUR(monthlyWageBill, userCurrency)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {(squadWages || []).length} jogadores no elenco
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">Capacidade do Estádio</CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{capacity.toLocaleString('pt-BR')}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {(clubState as any)?.clubs?.stadium_name || 'Estádio'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Semáforo Oficial do Fair Play Financeiro (FFP / PSR 2026) */}
      {(() => {
        const annualWage = monthlyWageBill * 12
        const ffpCap = Math.max(10_000_000, balance * 0.85 + Number((clubState as any)?.sponsor_annual_eur || 0) * 1.5)
        const ratio = Math.min(130, Math.round((annualWage / Math.max(1, ffpCap)) * 100))
        const ffpStatus =
          ratio <= 70
            ? { label: 'REGULAR (Conformidade FFP)', cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300', bar: 'bg-emerald-500' }
            : ratio <= 95
            ? { label: 'ALERTA FFP / PSR', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300', bar: 'bg-amber-500' }
            : { label: 'RISCO DE SANÇÃO FFP / PSR', cls: 'border-destructive/50 bg-destructive/15 text-destructive', bar: 'bg-destructive' }

        return (
          <Card className={`border ${ffpStatus.cls}`}>
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-black text-[10px]">
                    FAIR PLAY FINANCEIRO (FFP / PSR 2026)
                  </Badge>
                  <span className="font-black text-xs">{ffpStatus.label}</span>
                </div>
                <p className="text-xs opacity-85">
                  Folha anual projetada: <strong>{formatMoneyFromEUR(annualWage, userCurrency)}</strong> ({ratio}% do teto sustentável do clube).
                </p>
              </div>
              <div className="w-full sm:w-52 space-y-1">
                <div className="h-2.5 rounded-full bg-black/30 overflow-hidden">
                  <div className={`h-full transition-all ${ffpStatus.bar}`} style={{ width: `${Math.min(100, ratio)}%` }} />
                </div>
                <div className="flex justify-between text-[10px] opacity-75">
                  <span>0%</span>
                  <span>Limite 70%</span>
                  <span>100%</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })()}

      <BankLoanPanel
        saveId={saveId}
        currency={userCurrency}
        balance={balance}
        transferBanLevel={Number((clubState as any)?.transfer_ban_level || 0)}
        forcedRelegation={Boolean((clubState as any)?.forced_relegation)}
        loans={(bankLoans || []) as BankLoanRow[]}
      />

      <StadiumSocioPanel
        saveId={saveId}
        currency={userCurrency}
        currentSeason={save.current_season || 2026}
        ticketTier={((clubState as any)?.ticket_tier || 'STANDARD') as any}
        socioMembers={Number((clubState as any)?.socio_members ?? 15000)}
        lastSocioCampaignSeason={(clubState as any)?.last_socio_campaign_season || null}
      />

      <FacilitiesAndSponsorPanel
        saveId={saveId}
        currency={userCurrency}
        countryCode={userCountryCode}
        leagueTier={userLeagueTier}
        stadiumCapacity={capacity}
        stadiumName={(clubState as any)?.clubs?.stadium_name || 'Estádio'}
        tvClaimedThisSeason={(ledger || []).some((l: any) =>
          String(l.description || '').includes(`Direitos de TV — Temporada ${save.current_season || 2026}`)
        )}
        clubReputation={Number(unwrapOne((clubState as any)?.clubs)?.reputation || 65)}
        currentSeason={save.current_season || 2026}
        trainingLevel={Number((clubState as any)?.training_level || 1)}
        youthLevel={Number((clubState as any)?.youth_level || 1)}
        medicalLevel={Number((clubState as any)?.medical_level || 1)}
        sponsorName={(clubState as any)?.sponsor_name || null}
        sponsorAnnualEur={Number((clubState as any)?.sponsor_annual_eur || 0)}
        sponsorSeason={(clubState as any)?.sponsor_season || null}
      />

      <FinancesChart ledger={(ledger || []) as any} currency={userCurrency} />

      <Card className="bg-card/40 border-border">
        <CardHeader>
          <CardTitle>Extrato Financeiro</CardTitle>
          <CardDescription>Últimas movimentações registradas no universo</CardDescription>
        </CardHeader>
        <CardContent>
          {!ledger || ledger.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-lg">
              Nenhuma movimentação registrada ainda. Avance jogos ou realize operações no mercado.
            </div>
          ) : (
            <div className="space-y-2">
              {ledger.map((entry: any) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/40 text-sm"
                >
                  <div>
                    <div className="font-medium">{entry.description}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      <span>{formatDateBR(entry.entry_date)}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {entry.category}
                      </Badge>
                    </div>
                  </div>
                  <div className={`font-bold ${entry.amount >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {entry.amount >= 0 ? '+' : ''}
                    {formatMoneyFromEUR(entry.amount, userCurrency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
