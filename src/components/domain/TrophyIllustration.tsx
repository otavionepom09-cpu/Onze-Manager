import React from 'react'

function resolveTrophyImage(slug: string, name: string): string | null {
  const s = (slug || '').toLowerCase()
  const n = (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (s === 'ballon-dor' || n.includes('bola de ouro') || n.includes('ballon')) return '/trophies/ballon-dor.jpg'
  if (s.includes('champions') || n.includes('champions league')) return '/trophies/champions-league.jpg'
  if (n.includes('super mundial')) return '/trophies/super-club-world-cup.png'
  if (n.includes('intercontinental')) return '/trophies/intercontinental.png'
  if (s.includes('world-cup') || n.includes('mundial de clubes')) return '/trophies/club-world-cup.png'
  if (s.includes('premier-league') || n === 'premier league') return '/trophies/premier-league.png'
  if (s.includes('libertadores') || n.includes('libertadores')) return '/trophies/libertadores.png'
  if (s.includes('laliga') || n === 'laliga') return '/trophies/laliga.png'
  if (s.includes('fa-cup') || n === 'fa cup') return '/trophies/fa-cup.png'
  if (s.includes('europa-league') || n.includes('europa league')) return '/trophies/europa-league.png'
  if (s.includes('conference-league') || n.includes('conference league')) return '/trophies/conference-league.png'
  if (n === 'serie a') return '/trophies/serie-a-it.jpg'
  if (n.includes('bundesliga')) return '/trophies/bundesliga.jpg'
  if (s.includes('copa-del-rey') || n.includes('copa del rey')) return '/trophies/copa-del-rey.png'
  if (s.includes('copa-do-brasil') || n.includes('copa do brasil')) return '/trophies/copa-do-brasil.png'
  if (s === 'br-serie-a' || n.includes('brasileiro serie a')) return '/trophies/brasileirao-a.png'
  if (s === 'br-serie-b' || n.includes('brasileiro serie b')) return '/trophies/brasileirao-b.png'
  if (s === 'br-serie-c' || n.includes('brasileiro serie c')) return '/trophies/brasileirao-c.png'
  if (s === 'br-serie-d' || n.includes('brasileiro serie d')) return '/trophies/brasileirao-d.png'
  if (n.includes('ligue 1')) return '/trophies/ligue-1.jpg'
  if (s.includes('sul-americana') || n.includes('sul-americana')) return '/trophies/sul-americana.png'
  if (s.includes('recopa') || n.includes('recopa')) return '/trophies/recopa.png'
  if (s.includes('efl-cup') || n.includes('efl cup')) return '/trophies/efl-cup.png'
  if (s.includes('community-shield') || n.includes('community shield')) return '/trophies/community-shield.png'
  if (s.includes('es-supercopa') || n.includes('supercopa de espana')) return '/trophies/supercopa-es.png'
  if (s.includes('br-supercopa') || n.includes('supercopa do brasil')) return '/trophies/supercopa-br.png'
  if (s.includes('championship') || n === 'championship') return '/trophies/championship.png'
  if (s.includes('es-segunda') || n.includes('segunda division')) return '/trophies/segunda.png'
  if (s.includes('league-one') || n === 'league one') return '/trophies/league-one.png'
  if (s.includes('league-two') || n === 'league two') return '/trophies/league-two.png'
  if (s.includes('national-league') || n === 'national league') return '/trophies/national-league.png'
  if (s === 'br-est-sp' || n.includes('paulista')) return '/trophies/paulistao.png'
  if (s === 'br-est-rj' || n.includes('carioca')) return '/trophies/carioca.png'
  if (s === 'br-est-rs' || n.includes('gaucho')) return '/trophies/gaucho.png'
  if (s === 'br-est-mg' || n.includes('mineiro')) return '/trophies/mineiro.png'
  if (s === 'br-est-pr' || n.includes('paranaense')) return '/trophies/paranaense.png'
  if (s === 'br-est-ba' || n.includes('baiano')) return '/trophies/baiano.png'
  if (s === 'br-est-ce' || n.includes('cearense')) return '/trophies/cearense.png'
  if (s === 'br-est-pe' || n.includes('pernambucano')) return '/trophies/pernambucano.png'
  if (s === 'br-est-go' || n.includes('goiano')) return '/trophies/goiano.png'
  if (s === 'br-est-sc' || n.includes('catarinense')) return '/trophies/catarinense.png'
  if (n.includes('eredivisie')) return '/trophies/eredivisie.png'
  if (n.includes('primeira liga')) return '/trophies/primeira-liga.png'
  if (n.includes('liga profesional')) return '/trophies/argentina.png'
  if (n.includes('major league soccer')) return '/trophies/mls.jpg'
  if (n.includes('saudi pro league')) return '/trophies/saudi.png'
  if (n.includes('liga mx')) return '/trophies/ligamx.png'
  if (n.includes('j1 league')) return '/trophies/j1.png'

  return null
}

export function TrophyIllustration({
  slug,
  name = '',
  className = 'w-14 h-14',
}: {
  slug: string
  name?: string
  className?: string
}) {
  const realImg = resolveTrophyImage(slug, name)

  if (realImg) {
    return (
      <div className={`${className} rounded-lg bg-white/95 p-1 flex items-center justify-center overflow-hidden shadow-inner`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={realImg}
          alt={name || slug}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </div>
    )
  }

  const isGold =
    slug.includes('champions') ||
    slug.includes('libertadores') ||
    slug.includes('world') ||
    slug.includes('serie-a') ||
    slug.includes('premier') ||
    slug.includes('laliga')

  const primary = isGold ? '#facc15' : '#cbd5e1'
  const secondary = isGold ? '#ca8a04' : '#64748b'

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`grad-${slug}`} x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor={primary} />
          <stop offset="1" stopColor={secondary} />
        </linearGradient>
      </defs>
      <path d="M18 16H10C10 26 14 31 20 32" stroke={`url(#grad-${slug})`} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M46 16H54C54 26 50 31 44 32" stroke={`url(#grad-${slug})`} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M18 12H46V24C46 33 40 40 32 40C24 40 18 33 18 24V12Z" fill={`url(#grad-${slug})`} />
      <rect x="29" y="40" width="6" height="10" fill={secondary} />
      <path d="M20 50H44L46 56H18L20 50Z" fill={`url(#grad-${slug})`} />
      <circle cx="32" cy="23" r="4" fill="#0f172a" fillOpacity="0.35" />
    </svg>
  )
}
