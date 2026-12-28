'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Cloud, CloudCheck, LogIn, LogOut } from 'lucide-react'
import { linkCloudAccount, signInCloudAccount, signOutCloudAccount } from './accountActions'

export function CloudAccountCard({
  email,
  isAnonymous,
}: {
  email: string | null
  isAnonymous: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'link' | 'login'>('link')
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  if (email && !isAnonymous) {
    return (
      <Card className="mb-6 bg-emerald-500/5 border-emerald-500/30">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CloudCheck className="h-5 w-5 text-emerald-400 shrink-0" />
            <div className="text-sm">
              <div className="font-semibold flex items-center gap-2">
                Sincronizado na Nuvem
                <Badge variant="outline" className="text-emerald-400 border-emerald-500/40">
                  {email}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Suas carreiras ficam disponíveis em qualquer computador ou celular.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await signOutCloudAccount()
                router.refresh()
              })
            }
            className="gap-1.5"
          >
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </CardContent>
      </Card>
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    startTransition(async () => {
      if (mode === 'link') {
        const res = await linkCloudAccount(emailInput, passwordInput)
        if (!res.success) setMsg({ type: 'err', text: res.error })
        else {
          setMsg({ type: 'ok', text: res.message })
          router.refresh()
        }
      } else {
        const res = await signInCloudAccount(emailInput, passwordInput)
        if (!res.success) setMsg({ type: 'err', text: res.error })
        else {
          setOpen(false)
          router.refresh()
        }
      }
    })
  }

  return (
    <Card className="mb-6 bg-card/50 border-border">
      <CardHeader className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
        <div className="flex items-center gap-3">
          <Cloud className="h-5 w-5 text-primary shrink-0" />
          <div>
            <CardTitle className="text-sm">Salvar na Nuvem (Opcional)</CardTitle>
            <CardDescription className="text-xs">
              Jogue livremente como convidado ou vincule um e-mail para acessar suas carreiras em outros dispositivos.
            </CardDescription>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen((o) => !o)}>
          {open ? 'Fechar' : 'Vincular / Entrar'}
        </Button>
      </CardHeader>

      {open && (
        <CardContent className="pt-0 pb-4 px-4 space-y-3 border-t border-border/60">
          <div className="flex gap-2 pt-3">
            <Button
              type="button"
              size="sm"
              variant={mode === 'link' ? 'default' : 'ghost'}
              onClick={() => {
                setMode('link')
                setMsg(null)
              }}
            >
              Vincular E-mail (manter saves)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'login' ? 'default' : 'ghost'}
              onClick={() => {
                setMode('login')
                setMsg(null)
              }}
              className="gap-1.5"
            >
              <LogIn className="h-3.5 w-3.5" /> Já tenho conta
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-2 sm:grid-cols-3">
            <Input
              type="email"
              required
              placeholder="seu@email.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
            />
            <Input
              type="password"
              required
              minLength={6}
              placeholder="Senha (mín. 6 caracteres)"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
            />
            <Button type="submit" disabled={isPending} className="font-bold">
              {isPending
                ? 'Processando...'
                : mode === 'link'
                ? 'Salvar Conta na Nuvem'
                : 'Entrar'}
            </Button>
          </form>

          {msg && (
            <div
              className={`text-xs p-2.5 rounded-md ${
                msg.type === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-destructive/15 text-destructive'
              }`}
            >
              {msg.text}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}
