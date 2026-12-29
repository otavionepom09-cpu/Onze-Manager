'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Award, Briefcase, Calendar, Crown, Dumbbell, Euro, GraduationCap, History, Home, Landmark, Newspaper, Shield, Trophy, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AutoSaveGuard } from '@/components/layout/AutoSaveGuard'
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

  const navItems = [
    {
      href: `/play/${saveId}`,
      label: t('nav.overview'),
      icon: Activity,
      active: pathname === `/play/${saveId}`,
    },
    {
      href: `/play/${saveId}/squad`,
      label: t('nav.squad'),
      icon: Users,
      active: pathname.startsWith(`/play/${saveId}/squad`),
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
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Nav */}
        <header className="md:hidden border-b border-border bg-sidebar px-3 py-2 flex items-center justify-between gap-2 sticky top-0 z-40">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="h-5 w-5 text-primary shrink-0" />
            <span className="font-bold text-sm truncate">{clubName}</span>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <Link key={item.href} href={item.href}>
                  <Button
                    variant={item.active ? 'secondary' : 'ghost'}
                    size="icon"
                    title={item.label}
                    aria-label={item.label}
                  >
                    <Icon className="h-4 w-4" />
                  </Button>
                </Link>
              )
            })}
          </div>
        </header>

        <div className="flex-1 overflow-auto flex flex-col">{children}</div>
      </div>
    </div>
  )
}
