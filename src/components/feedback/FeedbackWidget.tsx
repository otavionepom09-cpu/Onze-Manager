'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Bug, CheckCircle2, Lightbulb, MessageSquarePlus, Sparkles } from 'lucide-react'
import { submitFeedbackTicket } from '@/app/actions/feedback'
import { useLocale } from '@/components/i18n/LocaleProvider'

export function FeedbackWidget() {
  const pathname = usePathname()
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState<'BUG' | 'IDEA' | 'TIP'>('BUG')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [reporterName, setReporterName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  // Não exibe o botão flutuante dentro do próprio painel /admin
  if (pathname?.startsWith('/admin')) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await submitFeedbackTicket({
      category,
      title,
      description,
      reporterName,
      pagePath: pathname || '/',
    })
    setBusy(false)
    if (res?.error) {
      setError(res.error)
      return
    }
    setSent(true)
    setTitle('')
    setDescription('')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          setSent(false)
          setError(null)
        }}
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-[#0B1120]/95 backdrop-blur-md px-4 py-2.5 text-xs font-bold text-white shadow-xl shadow-black/40 hover:border-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition-all"
      >
        <MessageSquarePlus className="h-4 w-4" />
        <span>{t('fb.button')}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('fb.title')}</DialogTitle>
            <DialogDescription>{t('fb.desc')}</DialogDescription>
          </DialogHeader>

          {sent ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
              <p className="text-sm font-medium">{t('fb.sent')}</p>
              <Button type="button" onClick={() => setOpen(false)}>
                OK
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'BUG' as const, label: t('fb.catBug'), icon: Bug },
                  { key: 'IDEA' as const, label: t('fb.catIdea'), icon: Lightbulb },
                  { key: 'TIP' as const, label: t('fb.catTip'), icon: Sparkles },
                ].map((opt) => {
                  const Icon = opt.icon
                  const active = category === opt.key
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCategory(opt.key)}
                      className={`p-2.5 rounded-lg border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                        active
                          ? 'border-primary bg-primary/15 text-primary'
                          : 'border-border bg-background/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fb-title">{t('fb.subject')}</Label>
                <Input
                  id="fb-title"
                  required
                  minLength={3}
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Botão de tática no celular / Ideia de campeonato..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fb-desc">{t('fb.details')}</Label>
                <textarea
                  id="fb-desc"
                  required
                  minLength={5}
                  maxLength={2500}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Explique o que aconteceu ou sua sugestão..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fb-name">{t('fb.name')}</Label>
                <Input
                  id="fb-name"
                  maxLength={80}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Opcional"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-destructive/15 border border-destructive/30 text-xs text-destructive">
                  {error}
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={busy} className="font-bold">
                  {busy ? 'Enviando...' : t('fb.send')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
