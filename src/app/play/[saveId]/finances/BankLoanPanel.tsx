'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AlertTriangle, Building, CheckCircle2, CreditCard, Minus, Plus, ShieldAlert } from 'lucide-react'
import { formatDateBR, formatMoneyFromEUR, type CurrencyCode } from '@/lib/formatters'
import { useToast } from '@/components/ui/ToastProvider'
import { payBankLoanAction, takeBankLoanAction } from './actions'

export interface BankLoanRow {
  id: string
  bank_name: string
  principal_eur: number
  interest_rate: number
  total_due_eur: number
  remaining_eur: number
  taken_date: string
  due_date: string
  status: 'ACTIVE' | 'OVERDUE' | 'PAID'
  ban_level_applied: number
}

const BAN_DESCRIPTIONS: Record<number, { title: string; desc: string }> = {
  1: {
    title: 'TRANSFER BAN NÍVEL 1 (3 meses de atraso)',
    desc: 'Proibido contratar jogadores (compra, empréstimo ou pré-contrato). Quite a dívida para liberar.',
  },
  2: {
    title: 'TRANSFER BAN TOTAL — NÍVEL 2 (6 meses de atraso)',
    desc: 'Proibido contratar, inscrever novos atletas (inclusive da base) e vender jogadores!',
  },
  3: {
    title: 'PUNIÇÃO DE PONTOS — NÍVEL 3 (9 meses de atraso)',
    desc: 'Transfer Ban Total ativo + perda de 6 pontos na tabela da liga. Com 12 meses o clube será rebaixado!',
  },
  4: {
    title: 'REBAIXAMENTO ADMINISTRATIVO — NÍVEL 4 (12 meses)',
    desc: 'Transfer Ban Total + perda de 18 pontos totais + rebaixamento compulsório decretado pela federação!',
  },
}

const LOAN_TIERS = [
  { label: 'Curto Prazo', amountEur: 2000000 },
  { label: 'Reforço de Caixa', amountEur: 5000000 },
  { label: 'Aporte Grande', amountEur: 10000000 },
  { label: 'Crédito Máximo', amountEur: 20000000 },
]

export function BankLoanPanel({
  saveId,
  currency,
  balance,
  transferBanLevel,
  forcedRelegation,
  loans,
}: {
  saveId: string
  currency: CurrencyCode
  balance: number
  transferBanLevel: number
  forcedRelegation: boolean
  loans: BankLoanRow[]
}) {
  const router = useRouter()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [customMillionsEur, setCustomMillionsEur] = useState<number>(25)

  const activeLoans = loans.filter((l) => l.status !== 'PAID')

  const handleTakeLoan = async (amountEur: number) => {
    setBusy(`take-${amountEur}`)
    setMsg(null)
    const res = await takeBankLoanAction(saveId, amountEur)
    setBusy(null)
    if (res?.error) {
      setMsg(`Erro: ${res.error}`)
      toast.error(res.error, 'Erro no empréstimo')
    } else {
      const text = `Empréstimo de ${formatMoneyFromEUR(amountEur, currency)} aprovado! Vencimento: ${formatDateBR(res.dueDate)}.`
      setMsg(text)
      toast.success(text, 'Onze Capital Bank')
      router.refresh()
    }
  }

  const handlePayLoan = async (loan: BankLoanRow, amountEur: number) => {
    setBusy(`pay-${loan.id}`)
    setMsg(null)
    const res = await payBankLoanAction(saveId, loan.id, amountEur)
    setBusy(null)
    if (res?.error) {
      setMsg(`Erro: ${res.error}`)
      toast.error(res.error, 'Erro no pagamento')
    } else {
      const text =
        res.remaining === 0
          ? 'Dívida quitada integralmente! Eventuais Transfer Bans deste contrato foram removidos.'
          : `Pagamento registrado! Saldo devedor restante: ${formatMoneyFromEUR(res.remaining || 0, currency)}.`
      setMsg(text)
      toast.success(text, 'Pagamento confirmado')
      router.refresh()
    }
  }

  return (
    <Card className="bg-card/40 border-border">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5 text-primary" />
              Onze Capital Bank — Empréstimos & Dívidas
            </CardTitle>
            <CardDescription>
              Aporte imediato com juros de 12% ao ano. Atrasos geram Transfer Ban progressivo (3m / 6m / 9m / 12m).
            </CardDescription>
          </div>
          {transferBanLevel > 0 ? (
            <Badge variant="destructive" className="gap-1.5 font-bold px-3 py-1">
              <ShieldAlert className="h-3.5 w-3.5" />
              TRANSFER BAN NÍVEL {transferBanLevel}
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5 text-emerald-400 border-emerald-500/40">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Situação Regular
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {transferBanLevel > 0 && BAN_DESCRIPTIONS[transferBanLevel] && (
          <div className="p-4 rounded-xl border border-destructive/50 bg-destructive/15 text-destructive space-y-1">
            <div className="font-black text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              {BAN_DESCRIPTIONS[transferBanLevel].title}
            </div>
            <p className="text-xs">{BAN_DESCRIPTIONS[transferBanLevel].desc}</p>
            {forcedRelegation && (
              <p className="text-xs font-bold pt-1">
                Rebaixamento administrativo já decretado para o fim da temporada atual.
              </p>
            )}
          </div>
        )}

        {msg && (
          <div className="p-3 rounded-lg bg-primary/15 border border-primary/30 text-sm font-medium text-primary">
            {msg}
          </div>
        )}

        {/* Empréstimos Ativos / Em Atraso */}
        {activeLoans.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Contratos em Aberto ({activeLoans.length}/2)
            </h4>
            {activeLoans.map((loan) => {
              const isOverdue = loan.status === 'OVERDUE'
              const halfAmount = Math.ceil(loan.remaining_eur / 2)
              return (
                <div
                  key={loan.id}
                  className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    isOverdue
                      ? 'border-destructive/50 bg-destructive/10'
                      : 'border-border bg-background/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{loan.bank_name}</span>
                      <Badge variant={isOverdue ? 'destructive' : 'secondary'} className="text-[10px]">
                        {isOverdue ? 'EM ATRASO' : 'EM DIA'}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Contratado em {formatDateBR(loan.taken_date)} • Vencimento:{' '}
                      <strong className={isOverdue ? 'text-destructive' : 'text-foreground'}>
                        {formatDateBR(loan.due_date)}
                      </strong>
                    </div>
                    <div className="text-sm font-black text-foreground">
                      Saldo devedor: {formatMoneyFromEUR(loan.remaining_eur, currency)}{' '}
                      <span className="text-xs font-normal text-muted-foreground">
                        (Total c/ juros: {formatMoneyFromEUR(loan.total_due_eur, currency)})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {loan.remaining_eur > 100000 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy !== null || balance < halfAmount}
                        onClick={() => handlePayLoan(loan, halfAmount)}
                        className="text-xs"
                      >
                        Pagar 50% ({formatMoneyFromEUR(halfAmount, currency)})
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy !== null || balance < loan.remaining_eur}
                      onClick={() => handlePayLoan(loan, loan.remaining_eur)}
                      className="text-xs font-bold gap-1"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {busy === `pay-${loan.id}` ? 'Quitando...' : 'Quitar 100%'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Solicitar Novo Empréstimo */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Solicitar Aporte Financeiro (Juros: 12% a.a. • Prazo: 12 meses)
            </h4>
            <span className="text-[11px] text-muted-foreground">Limite: 2 contratos ativos</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LOAN_TIERS.map((tier) => (
              <div
                key={tier.amountEur}
                className="p-3.5 rounded-xl border border-border bg-background/40 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-semibold">{tier.label}</div>
                  <div className="text-lg font-black text-primary">
                    {formatMoneyFromEUR(tier.amountEur, currency)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Pagar em 1 ano: {formatMoneyFromEUR(Math.round(tier.amountEur * 1.12), currency)}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy !== null || activeLoans.length >= 2}
                  onClick={() => handleTakeLoan(tier.amountEur)}
                  className="w-full font-bold text-xs"
                >
                  {busy === `take-${tier.amountEur}` ? 'Aprovando...' : 'Pedir Empréstimo'}
                </Button>
              </div>
            ))}
          </div>

          {/* Valor Personalizado Livre — 100% Mobile-Friendly (sem precisar arrastar!) */}
          <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-foreground">Valor Personalizado (Aporte Variado)</div>
                <div className="text-xs text-muted-foreground">
                  Pagar em 1 ano (12% juros):{' '}
                  <strong className="text-foreground">
                    {formatMoneyFromEUR(Math.round(customMillionsEur * 1_000_000 * 1.12), currency)}
                  </strong>
                </div>
              </div>
              <div className="font-black text-primary text-lg sm:text-xl">
                {formatMoneyFromEUR(customMillionsEur * 1_000_000, currency)}
              </div>
            </div>

            {/* Botões rápidos de toque (ideal para celular) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[1, 5, 15, 25, 35, 50].map((m) => (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={customMillionsEur === m ? 'default' : 'outline'}
                  onClick={() => setCustomMillionsEur(m)}
                  className="h-9 text-xs font-bold"
                >
                  {formatMoneyFromEUR(m * 1_000_000, currency).replace(/,00$/, '').replace('.000.000', 'M')}
                </Button>
              ))}
            </div>

            {/* Controle +/- + digitação direta */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex items-center gap-2 flex-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  onClick={() => setCustomMillionsEur((v) => Math.max(1, v - 1))}
                  aria-label="Diminuir valor"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <div className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-lg border border-input bg-background px-3">
                  <span className="text-xs text-muted-foreground">€</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={customMillionsEur}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(50, Number(e.target.value) || 1))
                      setCustomMillionsEur(val)
                    }}
                    className="w-16 text-center font-black text-base bg-transparent focus:outline-none"
                  />
                  <span className="text-xs text-muted-foreground">M (base EUR)</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  onClick={() => setCustomMillionsEur((v) => Math.min(50, v + 1))}
                  aria-label="Aumentar valor"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <Button
                type="button"
                disabled={busy !== null || activeLoans.length >= 2}
                onClick={() => handleTakeLoan(customMillionsEur * 1_000_000)}
                className="h-10 font-bold sm:px-6"
              >
                {busy === `take-${customMillionsEur * 1_000_000}` ? 'Aprovando...' : 'Solicitar Valor Escolhido'}
              </Button>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Regras de Inadimplência: <strong>3 meses</strong> = Transfer Ban (sem contratar) •{' '}
            <strong>6 meses</strong> = Ban Total (sem contratar, inscrever ou vender) •{' '}
            <strong>9 meses</strong> = -6 pontos na liga •{' '}
            <strong>12 meses</strong> = -12 pontos adicionais e rebaixamento administrativo.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
