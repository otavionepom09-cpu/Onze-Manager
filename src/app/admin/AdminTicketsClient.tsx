'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  Clock,
  Lightbulb,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import {
  adminFetchTicketsAction,
  adminLoginAction,
  adminLogoutAction,
  adminUpdateTicketStatusAction,
} from './actions'

export interface Ticket {
  id: string
  category: 'BUG' | 'IDEA' | 'TIP'
  title: string
  description: string
  reporter_name?: string | null
  page_path?: string | null
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
  created_at: string
}

export function AdminTicketsClient({
  initialAuthenticated,
  initialEmail,
  initialTickets,
}: {
  initialAuthenticated: boolean
  initialEmail: string | null
  initialTickets: Ticket[]
}) {
  const [email, setEmail] = useState(initialEmail || '')
  const [password, setPassword] = useState('')
  const [authenticated, setAuthenticated] = useState(initialAuthenticated)
  const [adminEmail, setAdminEmail] = useState<string | null>(initialEmail)
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets)
  const [filterCat, setFilterCat] = useState<'ALL' | 'BUG' | 'IDEA' | 'TIP'>('ALL')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await adminLoginAction(email, password)
    setBusy(false)
    if (res?.error) {
      setError(res.error)
      return
    }
    setTickets(res.tickets || [])
    setAdminEmail(res.email || email)
    setAuthenticated(true)
    setPassword('')
  }

  const handleRefresh = async () => {
    setBusy(true)
    const res = await adminFetchTicketsAction()
    setBusy(false)
    if (res?.success) setTickets(res.tickets || [])
  }

  const handleStatus = async (id: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') => {
    const res = await adminUpdateTicketStatusAction(id, status)
    if (res?.success) {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)))
    }
  }

  const handleLogout = async () => {
    await adminLogoutAction()
    setAuthenticated(false)
    setAdminEmail(null)
    setTickets([])
  }

  const filtered = tickets.filter((t) => filterCat === 'ALL' || t.category === filterCat)

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <Card className="w-full max-w-md bg-card/60 border-border shadow-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Acesso Restrito — Admin Onze Manager
            </CardTitle>
            <CardDescription>
              Faça login com sua conta de administrador autorizada para gerenciar os tickets dos jogadores.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email">E-mail de Administrador</Label>
                <Input
                  id="admin-email"
                  type="email"
                  placeholder="seu-email@dominio.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Senha</Label>
                <Input
                  id="admin-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error && (
                <div className="p-2.5 rounded-lg bg-destructive/15 border border-destructive/30 text-xs text-destructive">
                  {error}
                </div>
              )}
              <Button type="submit" disabled={busy} className="w-full font-bold">
                {busy ? 'Autenticando...' : 'Entrar no Painel Admin'}
              </Button>
              <Link href="/" className="block text-center text-xs text-muted-foreground hover:text-foreground">
                ← Voltar ao Onze Manager
              </Link>
            </form>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-5xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-primary" />
            Central Admin de Tickets
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Logado como <strong className="text-foreground">{adminEmail}</strong> • {tickets.length} tickets •{' '}
            {tickets.filter((t) => t.status === 'OPEN').length} abertos
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={busy} className="gap-1.5">
            <RefreshCw className="h-4 w-4" /> Atualizar
          </Button>
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5 text-destructive">
            <LogOut className="h-4 w-4" /> Sair
          </Button>
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Site
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'BUG', 'IDEA', 'TIP'] as const).map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={filterCat === cat ? 'default' : 'outline'}
            onClick={() => setFilterCat(cat)}
          >
            {cat === 'ALL' ? 'Todos' : cat === 'BUG' ? 'Bugs' : cat === 'IDEA' ? 'Novas Ideias' : 'Dicas'}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="bg-card/40 border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhum ticket encontrado nesta categoria.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <Card key={t.id} className="bg-card/50 border-border">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={t.category === 'BUG' ? 'destructive' : 'secondary'}
                      className="gap-1 text-[10px]"
                    >
                      {t.category === 'BUG' ? (
                        <Bug className="h-3 w-3" />
                      ) : t.category === 'IDEA' ? (
                        <Lightbulb className="h-3 w-3" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      {t.category}
                    </Badge>
                    <CardTitle className="text-base">{t.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={t.status === 'OPEN' ? 'default' : 'outline'}
                      className="h-7 text-[11px]"
                      onClick={() => handleStatus(t.id, 'OPEN')}
                    >
                      Aberto
                    </Button>
                    <Button
                      size="sm"
                      variant={t.status === 'IN_PROGRESS' ? 'default' : 'outline'}
                      className="h-7 text-[11px] gap-1"
                      onClick={() => handleStatus(t.id, 'IN_PROGRESS')}
                    >
                      <Clock className="h-3 w-3" /> Em andamento
                    </Button>
                    <Button
                      size="sm"
                      variant={t.status === 'RESOLVED' ? 'default' : 'outline'}
                      className="h-7 text-[11px] gap-1"
                      onClick={() => handleStatus(t.id, 'RESOLVED')}
                    >
                      <CheckCircle2 className="h-3 w-3" /> Resolvido
                    </Button>
                  </div>
                </div>
                <CardDescription className="text-xs">
                  {t.reporter_name || 'Jogador anônimo'} • Página: {t.page_path || '/'} •{' '}
                  {new Date(t.created_at).toLocaleString('pt-BR')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap text-foreground/90">{t.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
