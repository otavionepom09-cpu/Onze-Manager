'use client'

import React, { createContext, useCallback, useContext, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

type ToastVariant = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  title?: string
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  success: (message: string, title?: string) => void
  error: (message: string, title?: string) => void
  info: (message: string, title?: string) => void
}

const ToastContext = createContext<ToastContextValue>({
  success: () => {},
  error: () => {},
  info: () => {},
})

let nextId = 1

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (variant: ToastVariant, message: string, title?: string) => {
      const id = nextId++
      setToasts((prev) => [...prev.slice(-3), { id, variant, message, title }])
      setTimeout(() => remove(id), 4500)
    },
    [remove]
  )

  const value: ToastContextValue = {
    success: useCallback((msg, title) => push('success', msg, title), [push]),
    error: useCallback((msg, title) => push('error', msg, title), [push]),
    info: useCallback((msg, title) => push('info', msg, title), [push]),
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Container de notificações in-game */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((t) => {
          const styles =
            t.variant === 'success'
              ? 'border-emerald-500/40 bg-[#0d1714]/95 text-emerald-100 shadow-emerald-500/15'
              : t.variant === 'error'
              ? 'border-red-500/40 bg-[#1a0f12]/95 text-red-100 shadow-red-500/15'
              : 'border-sky-500/40 bg-[#0f1621]/95 text-sky-100 shadow-sky-500/15'

          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'error'
              ? AlertTriangle
              : Info

          const iconColor =
            t.variant === 'success'
              ? 'text-emerald-400'
              : t.variant === 'error'
              ? 'text-red-400'
              : 'text-sky-400'

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-200 ${styles}`}
            >
              <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${iconColor}`} />
              <div className="flex-1 min-w-0 text-sm">
                {t.title && <div className="font-bold leading-snug">{t.title}</div>}
                <div className="text-xs leading-relaxed opacity-90">{t.message}</div>
              </div>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                aria-label="Fechar notificação"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
