'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'

export function AutoSaveGuard({ saveId }: { saveId: string }) {
  const [lastSaved, setLastSaved] = useState<string>('agora')
  const lastBeaconRef = useRef<number>(0)

  useEffect(() => {
    const triggerAutosave = (reason: 'exit' | 'hidden') => {
      const now = Date.now()
      // Evita disparos duplicados em menos de 10 segundos
      if (now - lastBeaconRef.current < 10_000) return
      lastBeaconRef.current = now

      const url = `/api/saves/${saveId}/autosave`
      const payload = JSON.stringify({ reason })

      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' })
        navigator.sendBeacon(url, blob)
      } else {
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {})
      }

      const timeStr = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      setLastSaved(timeStr)
    }

    const handlePageHide = () => triggerAutosave('exit')
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        triggerAutosave('hidden')
      }
    }

    window.addEventListener('pagehide', handlePageHide)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [saveId])

  return (
    <div className="flex items-center gap-1.5 text-[11px] text-emerald-400/90 pt-1">
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      <span className="truncate">Salvo automaticamente ({lastSaved})</span>
    </div>
  )
}
