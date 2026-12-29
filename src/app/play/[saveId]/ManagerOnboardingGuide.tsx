'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Trophy,
} from 'lucide-react'

interface StepDef {
  id: string
  title: string
  summary: string
  tip: string
  href?: (saveId: string) => string
  cta?: string
}

const GUIDE_STEPS: StepDef[] = [
  {
    id: 'squad',
    title: '1. Conheça seu Elenco & Atributos (1–20)',
    summary:
      'Abra a aba Elenco, clique no ícone de ficha (olho) de um jogador para ver seus 42 atributos reais, use o Comparador de Atletas e converse com seu capitão para subir a moral.',
    tip: 'Dica: você também pode emprestar joias da reserva para outro clube ganhar minutos e chamá-las de volta com +2 a +4 OVR.',
    href: (id) => `/play/${id}/squad`,
    cta: 'Abrir Elenco',
  },
  {
    id: 'tactics',
    title: '2. Monte sua Tática & Salve os 11 Titulares',
    summary:
      'Na prancheta interativa, escolha sua formação (4-3-3, 4-2-3-1, etc.), ajuste mentalidade e pressão, confira o entrosamento (verde = posição natural) e clique em "Salvar Táticas".',
    tip: 'Dica: clique em "Auto-Escalar Melhor 11" se quiser uma escalação inicial instantânea.',
    href: (id) => `/play/${id}/tactics`,
    cta: 'Ir para Táticas',
  },
  {
    id: 'training',
    title: '3. Treinamento & Comissão Técnica (1★ a 5★)',
    summary:
      'Defina o foco de treino semanal e invista na sua Comissão Técnica. Comissão fraca trava o crescimento; comissão 4★–5★ permite que seus jogadores ultrapassem o potencial inicial!',
    tip: 'Dica: clique em "Aplicar Ciclo de Evolução" para colher o salto de evolução do seu elenco.',
    href: (id) => `/play/${id}/training`,
    cta: 'Ir para Treinamento',
  },
  {
    id: 'finances',
    title: '4. Patrocinador Master, Sócio-Torcedor & Finanças',
    summary:
      'Assine um Patrocinador Master para reforçar o caixa logo no início da temporada, ajuste o preço dos ingressos e lance sua campanha de Sócio-Torcedor.',
    tip: 'Atenção: mantenha caixa para a folha salarial mensal (3 meses atrasados = rescisão na Justiça) e, se usar o Onze Capital Bank, pague no prazo para evitar Transfer Ban e perda de pontos.',
    href: (id) => `/play/${id}/finances`,
    cta: 'Abrir Finanças',
  },
  {
    id: 'market',
    title: '5. Reforce o Time no Mercado Global (10.160+ atletas reais)',
    summary:
      'Busque jogadores de 16 países filtrando por Liga, Posição, Idade ou use os atalhos de Scout (Joias Sub-21, Argentina, Portugal). Você pode comprar, emprestar (15%), assinar pré-contrato (8%) ou pagar a multa rescisória.',
    tip: 'Dica: clubes no Brasil negociam em R$ com conversão automática quando propõem a clubes da Europa (€/£).',
    href: (id) => `/play/${id}/market`,
    cta: 'Ir para o Mercado',
  },
  {
    id: 'matchday',
    title: '6. Comande sua Primeira Partida no Campo 2D',
    summary:
      'No Dashboard, clique em "Jogar Partida" (ou "Avançar até Próximo Jogo"). Acompanhe os 22 jogadores ao vivo no Campo 2D, dê a palestra no intervalo, mude a mentalidade e faça substituições.',
    tip: 'Dica: clássicos históricos aparecem marcados com 🔥 CLÁSSICO e valem peso dobrado para a torcida.',
  },
  {
    id: 'cups',
    title: '7. Disputas de Taças & Super Mundial da FIFA',
    summary:
      'Na aba Competições, além dos pontos corridos da Liga, você pode sortear a Copa Nacional, Estadual (Brasil), Libertadores/Champions, Copa Intercontinental e o Super Mundial de Clubes da FIFA (€ 40M)!',
    tip: 'Dica: ao concluir todas as partidas de uma fase mata-mata, clique em "Avançar Fase / Coroar Campeão" para seguir até a Final e gravar a taça na Galeria de Troféus.',
    href: (id) => `/play/${id}/competitions`,
    cta: 'Ver Competições',
  },
]

export function ManagerOnboardingGuide({ saveId }: { saveId: string }) {
  const storageKey = `onze_guide_v10_${saveId}`
  const [completed, setCompleted] = useState<string[]>([])
  const [expanded, setExpanded] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed.completed)) setCompleted(parsed.completed)
        if (typeof parsed.expanded === 'boolean') setExpanded(parsed.expanded)
      } else {
        // Primeiro acesso nesta carreira: abre automaticamente para guiar o novo treinador!
        setExpanded(true)
      }
    } catch {
      setExpanded(false)
    }
    setHydrated(true)
  }, [storageKey])

  const persist = (nextCompleted: string[], nextExpanded: boolean) => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ completed: nextCompleted, expanded: nextExpanded })
      )
    } catch {
      // ignore
    }
  }

  const toggleStep = (id: string) => {
    const next = completed.includes(id)
      ? completed.filter((x) => x !== id)
      : [...completed, id]
    setCompleted(next)
    persist(next, expanded)
  }

  const toggleExpanded = () => {
    const next = !expanded
    setExpanded(next)
    persist(completed, next)
  }

  if (!hydrated) return null

  const pct = Math.round((completed.length / GUIDE_STEPS.length) * 100)
  const allDone = completed.length === GUIDE_STEPS.length

  return (
    <Card className="bg-card/50 border-primary/25 shadow-lg">
      <CardHeader className="py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/15 border border-primary/30">
              {allDone ? (
                <Trophy className="h-5 w-5 text-amber-400" />
              ) : (
                <BookOpen className="h-5 w-5 text-primary" />
              )}
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                Guia Passo a Passo do Treinador
                <Badge variant={allDone ? 'default' : 'secondary'} className="text-[10px]">
                  {allDone ? 'Licenciado 100%' : `${completed.length}/${GUIDE_STEPS.length} passos (${pct}%)`}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                {allDone
                  ? 'Parabéns! Você domina todos os sistemas do Onze Manager. Reabra quando quiser consultar.'
                  : 'Evolua passo a passo enquanto comanda seu clube — marque cada etapa conforme completar.'}
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleExpanded}
            className="gap-1.5 text-xs font-bold"
          >
            {expanded ? (
              <>
                Recolher Guia <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Abrir Tutorial <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>

        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden mt-3">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 space-y-2.5">
          {GUIDE_STEPS.map((st) => {
            const done = completed.includes(st.id)
            return (
              <div
                key={st.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  done
                    ? 'border-emerald-500/30 bg-emerald-500/5 opacity-80'
                    : 'border-border bg-background/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStep(st.id)}
                    className="mt-0.5 shrink-0 text-primary hover:scale-110 transition-transform"
                    title={done ? 'Desmarcar etapa' : 'Marcar etapa como concluída'}
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-muted-foreground" />
                    )}
                  </button>
                  <div className="space-y-1">
                    <div className={`text-sm font-bold ${done ? 'line-through text-muted-foreground' : ''}`}>
                      {st.title}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{st.summary}</p>
                    <p className="text-[11px] text-primary/90 font-medium">{st.tip}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 md:pl-0">
                  {st.href && st.cta && (
                    <Link href={st.href(saveId)}>
                      <Button size="sm" variant="secondary" className="h-8 text-xs font-bold gap-1">
                        {st.cta}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={done ? 'ghost' : 'outline'}
                    onClick={() => toggleStep(st.id)}
                    className="h-8 text-xs"
                  >
                    {done ? 'Feito ✓' : 'Concluir'}
                  </Button>
                </div>
              </div>
            )
          })}
        </CardContent>
      )}
    </Card>
  )
}
