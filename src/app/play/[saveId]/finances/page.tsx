import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Building2, Euro, Landmark, Users } from 'lucide-react'
import { formatCurrencyEUR, formatDateBR } from '@/lib/formatters'

export default async function FinancesPage({ params }: { params: Promise<{ saveId: string }> }) {
  const { saveId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/saves')

  const { data: save } = await supabase
    .from('saves')
    .select('id, managers!inner(club_id)')
    .eq('id', saveId)
    .eq('user_id', user.id)
    .single()

  if (!save || !save.managers || save.managers.length === 0) {
    redirect('/saves')
  }

  const userClubId = save.managers[0].club_id

  const [{ data: clubState }, { data: squadWages }, { data: ledger }] = await Promise.all([
    supabase
      .from('save_clubs')
      .select('finance_balance, stadium_capacity, clubs(name, reputation, stadium_name)')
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
  ])

  const balance = Number(clubState?.finance_balance || 0)
  const capacity = clubState?.stadium_capacity || 10000
  const monthlyWageBill = (squadWages || []).reduce(
    (acc: number, row: any) => acc + Number(row.players?.wage || 0),
    0
  )

  return (
    <main className="flex-1 overflow-auto flex flex-col p-6 space-y-6">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
          <Landmark className="h-7 w-7 text-primary" />
          Finanças do Clube
        </h2>
        <p className="text-muted-foreground mt-1">
          Acompanhe saldo em caixa, folha salarial e movimentações da carreira.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">Saldo em Caixa</CardTitle>
            <Euro className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-primary">{formatCurrencyEUR(balance)}</div>
            <p className="text-xs text-muted-foreground mt-1">Disponível para transferências e obras</p>
          </CardContent>
        </Card>

        <Card className="bg-card/40 border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm text-muted-foreground">Folha Salarial Mensal</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{formatCurrencyEUR(monthlyWageBill)}</div>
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
                    {formatCurrencyEUR(entry.amount)}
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
