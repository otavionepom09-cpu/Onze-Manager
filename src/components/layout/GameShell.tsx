'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Award, Briefcase, Calendar, Crown, Dumbbell, Euro, Flag, GraduationCap, History, Home, Landmark, Menu, MessageSquare, Newspaper, Shield, Smartphone, Trophy, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AutoSaveGuard } from '@/components/layout/AutoSaveGuard'
import { SpotifyMiniPlayer } from '@/components/layout/SpotifyMiniPlayer'
import { useLocale } from '@/components/i18n/LocaleProvider'
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher'
import { ManagerAvatar } from '@/components/domain/ManagerAvatar'
import { getClubTheme } from '@/lib/constants/clubColors'

interface GameShellProps {
  saveId: string
  saveName: string
  clubName: string
  managerName: string
  managerAvatarKey?: string | null
  currentDateFormatted: string
  children: React.ReactNode
}

export function GameShell({
  saveId,
  saveName,
  clubName,
  managerName,
  managerAvatarKey,
  currentDateFormatted,
  children,
}: GameShellProps) {
  const pathname = usePathname()
  const { t } = useLocale()
  const clubTheme = getClubTheme(clubName)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navItems = [
    {
      href: `/play/${saveId}`,
      label: t('nav.overview'),
      icon: Activity,
      active: pathname === `/play/${saveId}`,
    },
    {
      href: `/play/${saveId}/messages`,
      label: 'Celular / Mensagens',
      icon: Smartphone,
      active: pathname.startsWith(`/play/${saveId}/messages`),
    },
    {
      href: `/play/${saveId}/squad`,
      label: t('nav.squad'),
      icon: Users,
      active: pathname.startsWith(`/play/${saveId}/squad`),
    },
    {
      href: `/play/${saveId}/locker-room`,
      label: 'Vestiário',
      icon: MessageSquare,
      active: pathname.startsWith(`/play/${saveId}/locker-room`),
    },
    {
      href: `/play/${saveId}/tactics`,
      label: t('nav.tactics'),
      icon: Shield,
      active: pathname.startsWith(`/play/${saveId}/tactics`),
    },
    {
      href: `/play/${saveId}/training`,
      label: t('nav.training'),
      icon: Dumbbell,
      active: pathname.startsWith(`/play/${saveId}/training`),
    },
    {
      href: `/play/${saveId}/youth`,
      label: t('nav.youth'),
      icon: GraduationCap,
      active: pathname.startsWith(`/play/${saveId}/youth`),
    },
    {
      href: `/play/${saveId}/calendar`,
      label: t('nav.calendar'),
      icon: Calendar,
      active: pathname.startsWith(`/play/${saveId}/calendar`),
    },
    {
      href: `/play/${saveId}/competitions`,
      label: t('nav.competitions'),
      icon: Trophy,
      active: pathname.startsWith(`/play/${saveId}/competitions`),
    },
    {
      href: `/play/${saveId}/national-teams`,
      label: 'Seleções (Copa 2026)',
      icon: Flag,
      active: pathname.startsWith(`/play/${saveId}/national-teams`),
    },
    {
      href: `/play/${saveId}/market`,
      label: t('nav.market'),
      icon: Euro,
      active: pathname.startsWith(`/play/${saveId}/market`),
    },
    {
      href: `/play/${saveId}/finances`,
      label: t('nav.finances'),
      icon: Landmark,
      active: pathname.startsWith(`/play/${saveId}/finances`),
    },
    {
      href: `/play/${saveId}/news`,
      label: t('nav.news'),
      icon: Newspaper,
      active: pathname.startsWith(`/play/${saveId}/news`),
    },
    {
      href: `/play/${saveId}/trophies`,
      label: t('nav.trophies'),
      icon: Award,
      active: pathname.startsWith(`/play/${saveId}/trophies`),
    },
    {
      href: `/play/${saveId}/ranking`,
      label: t('nav.ranking'),
      icon: Crown,
      active: pathname.startsWith(`/play/${saveId}/ranking`),
    },
    {
      href: `/play/${saveId}/jobs`,
      label: t('nav.jobs'),
      icon: Briefcase,
      active: pathname.startsWith(`/play/${saveId}/jobs`),
    },
    {
      href: `/play/${saveId}/history`,
      label: t('nav.history'),
      icon: History,
      active: pathname.startsWith(`/play/${saveId}/history`),
    },
    {
      href: '/saves',
      label: t('nav.saves'),
      icon: Home,
      active: false,
    },
  ]

  return (
    <div
      className="flex min-h-screen bg-background"
      style={
        {
          '--club-primary': clubTheme.primary,
          '--club-secondary': clubTheme.secondary,
          '--club-accent': clubTheme.accentText,
        } as React.CSSProperties
      }
    >
      {/* Desktop Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar hidden md:flex flex-col shrink-0">
        <div className="h-1.5 w-full shrink-0" style={{ background: clubTheme.stripeCss }} />
        <div className="p-4 border-b border-border flex items-center gap-2.5">
          <img src="/logo.png" alt="Onze Manager" className="h-8 w-8 rounded-lg shrink-0" />
          <div className="min-w-0">
            <div className="font-black text-sm leading-tight truncate">ONZE MANAGER</div>
            <div className="text-[11px] font-semibold truncate" style={{ color: clubTheme.accentText }}>
              {clubName}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href} className="block">
                <Button
                  variant={item.active ? 'secondary' : 'ghost'}
                  className="w-full justify-start gap-2"
                  style={
                    item.active
                      ? {
                          borderLeft: `3px solid ${clubTheme.accentText}`,
                          color: clubTheme.accentText,
                        }
                      : undefined
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Button>
              </Link>
            )
          })}

          {/* Player do Spotify encaixado logo abaixo de Trocar Carreira — zero sobreposição */}
          <div className="pt-2">
            <SpotifyMiniPlayer variant="sidebar" />
          </div>
        </nav>

        <div className="p-4 border-t border-border text-xs text-muted-foreground space-y-2.5">
          <div className="flex items-center gap-2.5">
            <ManagerAvatar avatarKey={managerAvatarKey} size={42} className="ring-1 ring-emerald-500/40" />
            <div className="min-w-0">
              <div className="font-bold text-foreground truncate">{managerName}</div>
              <div className="text-[11px] text-primary font-semibold">{currentDateFormatted}</div>
            </div>
          </div>
          <LanguageSwitcher compact />
          <AutoSaveGuard saveId={saveId} />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 w-full">
        {/* Mobile Top Bar + Drawer */}
        <header className="md:hidden border-b border-border bg-sidebar sticky top-0 z-40">
          <div className="h-1 w-full" style={{ background: clubTheme.stripeCss }} />
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ManagerAvatar avatarKey={managerAvatarKey} size={32} />
              <div className="min-w-0">
                <div className="font-black text-sm leading-tight truncate" style={{ color: clubTheme.accentText }}>
                  {clubName}
                </div>
                <div className="text-[10px] text-muted-foreground truncate">
                  {managerName} • {currentDateFormatted}
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Abrir menu"
              className="h-9 px-2.5 gap-1.5 shrink-0"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span className="text-xs font-bold">Menu</span>
            </Button>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-border bg-sidebar/98 backdrop-blur-xl px-3 py-3 max-h-[75vh] overflow-y-auto space-y-3 shadow-2xl">
              <div className="grid grid-cols-2 gap-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block"
                    >
                      <Button
                        variant={item.active ? 'secondary' : 'ghost'}
                        size="sm"
                        className="w-full justify-start gap-2 h-9 text-xs"
                        style={
                          item.active
                            ? { borderLeft: `3px solid ${clubTheme.accentText}`, color: clubTheme.accentText }
                            : undefined
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Button>
                    </Link>
                  )
                })}
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                <LanguageSwitcher compact />
                <AutoSaveGuard saveId={saveId} />
              </div>
            </div>
          )}
        </header>

        <div className="flex-1 overflow-auto flex flex-col pb-16 md:pb-0">{children}</div>

        {/* Mobile Bottom Tab Bar (5 acessos rápidos) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-sidebar/95 backdrop-blur-xl px-1 py-1 grid grid-cols-5 gap-1">
          {[navItems[0], navItems[1], navItems[2], navItems[7], navItems[5]].map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  item.active ? 'bg-secondary/80' : 'text-muted-foreground'
                }`}
                style={item.active ? { color: clubTheme.accentText } : undefined}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
      {/* Versão flutuante apenas no mobile */}
      <div className="md:hidden">
        <SpotifyMiniPlayer variant="floating" />
      </div>
    </div>
  )
}
