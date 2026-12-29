import React from 'react'

interface TrophyAsset {
  src: string
  kind: 'logo' | 'flag'
}

function resolveTrophyAsset(slug: string, name: string): TrophyAsset | null {
  const s = (slug || '').toLowerCase()
  const n = (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  // Continentais e Mundiais
  if (s.includes('champions') || n.includes('champions league')) return { src: '/trophies/champions-league.png', kind: 'logo' }
  if (n.includes('super mundial')) return { src: '/trophies/super-club-world-cup.png', kind: 'logo' }
  if (n.includes('intercontinental')) return { src: '/trophies/intercontinental.png', kind: 'logo' }
  if (s.includes('world-cup') || n.includes('mundial de clubes')) return { src: '/trophies/club-world-cup.png', kind: 'logo' }
  if (s.includes('libertadores') || n.includes('libertadores')) return { src: '/trophies/libertadores.png', kind: 'logo' }
  if (s.includes('europa-league') || n.includes('europa league')) return { src: '/trophies/europa-league.png', kind: 'logo' }
  if (s.includes('conference-league') || n.includes('conference league')) return { src: '/trophies/conference-league.png', kind: 'logo' }
  if (s.includes('sul-americana') || n.includes('sul-americana')) return { src: '/trophies/sul-americana.png', kind: 'logo' }
  if (s.includes('recopa') || n.includes('recopa')) return { src: '/trophies/recopa.png', kind: 'logo' }

  // Inglaterra
  if (s.includes('premier-league') || n === 'premier league') return { src: '/trophies/premier-league.png', kind: 'logo' }
  if (s.includes('fa-cup') || n === 'fa cup') return { src: '/trophies/fa-cup.png', kind: 'logo' }
  if (s.includes('efl-cup') || n.includes('efl cup')) return { src: '/trophies/efl-cup.png', kind: 'logo' }
  if (s.includes('community-shield') || n.includes('community shield')) return { src: '/trophies/community-shield.png', kind: 'logo' }
  if (s.includes('championship') || n === 'championship') return { src: '/trophies/championship.png', kind: 'logo' }
  if (s.includes('league-one') || n === 'league one') return { src: '/trophies/league-one.png', kind: 'logo' }
  if (s.includes('league-two') || n === 'league two') return { src: '/trophies/league-two.png', kind: 'logo' }
  if (s.includes('national-league') || n === 'national league') return { src: '/trophies/national-league.png', kind: 'logo' }

  // Espanha
  if (s.includes('laliga') || n === 'laliga') return { src: '/trophies/laliga.png', kind: 'logo' }
  if (s.includes('copa-del-rey') || n.includes('copa del rey')) return { src: '/trophies/copa-del-rey.png', kind: 'logo' }
  if (s.includes('es-supercopa') || n.includes('supercopa de espana')) return { src: '/trophies/supercopa-es.png', kind: 'logo' }
  if (s.includes('es-segunda') || n.includes('segunda division')) return { src: '/trophies/segunda.png', kind: 'logo' }
  if (s.includes('primera-rfef') || n.includes('primera federacion')) return { src: '/trophies/primera-rfef.png', kind: 'logo' }
  if (s.includes('segunda-rfef') || n.includes('segunda federacion')) return { src: '/trophies/segunda-rfef.png', kind: 'logo' }
  if (s.includes('tercera-rfef') || n.includes('tercera federacion')) return { src: '/trophies/tercera-rfef.png', kind: 'logo' }

  // Brasil Nacionais
  if (s.includes('copa-do-brasil') || n.includes('copa do brasil')) return { src: '/trophies/copa-do-brasil.png', kind: 'logo' }
  if (s === 'br-serie-a' || n.includes('brasileiro serie a')) return { src: '/trophies/brasileirao-a.png', kind: 'logo' }
  if (s === 'br-serie-b' || n.includes('brasileiro serie b')) return { src: '/trophies/brasileirao-b.png', kind: 'logo' }
  if (s === 'br-serie-c' || n.includes('brasileiro serie c')) return { src: '/trophies/brasileirao-c.png', kind: 'logo' }
  if (s === 'br-serie-d' || n.includes('brasileiro serie d')) return { src: '/trophies/brasileirao-d.png', kind: 'logo' }
  if (s.includes('br-supercopa') || n.includes('supercopa do brasil')) return { src: '/trophies/supercopa-br.png', kind: 'logo' }

  // Todos os 27 Estaduais Brasileiros (Logo oficial ou Bandeira Oficial do Estado)
  if (s === 'br-est-sp' || n.includes('paulista')) return { src: '/trophies/state-sp.png', kind: 'flag' }
  if (s === 'br-est-rj' || n.includes('carioca')) return { src: '/trophies/state-rj.png', kind: 'flag' }
  if (s === 'br-est-rs' || n.includes('gaucho')) return { src: '/trophies/state-rs.png', kind: 'flag' }
  if (s === 'br-est-mg' || n.includes('mineiro')) return { src: '/trophies/state-mg.png', kind: 'flag' }
  if (s === 'br-est-pr' || n.includes('paranaense')) return { src: '/trophies/state-pr.png', kind: 'flag' }
  if (s === 'br-est-ba' || n.includes('baiano')) return { src: '/trophies/state-ba.png', kind: 'flag' }
  if (s === 'br-est-ce' || n.includes('cearense')) return { src: '/trophies/state-ce.png', kind: 'flag' }
  if (s === 'br-est-sc' || n.includes('catarinense')) return { src: '/trophies/state-sc.png', kind: 'flag' }
  if (s === 'br-est-go' || n.includes('goiano')) return { src: '/trophies/state-go.png', kind: 'flag' }
  if (s === 'br-est-pe' || n.includes('pernambucano')) return { src: '/trophies/state-pe.png', kind: 'flag' }
  if (s === 'br-est-pa' || n.includes('paraense')) return { src: '/trophies/state-pa.png', kind: 'flag' }
  if (s === 'br-est-mt' || n.includes('mato-grossense') && !n.includes('sul-mato')) return { src: '/trophies/state-mt.png', kind: 'flag' }
  if (s === 'br-est-ms' || n.includes('sul-mato-grossense')) return { src: '/trophies/state-ms.png', kind: 'flag' }
  if (s === 'br-est-al' || n.includes('alagoano')) return { src: '/trophies/state-al.png', kind: 'flag' }
  if (s === 'br-est-am' || n.includes('amazonense')) return { src: '/trophies/state-am.png', kind: 'flag' }
  if (s === 'br-est-rn' || n.includes('potiguar')) return { src: '/trophies/state-rn.png', kind: 'flag' }
  if (s === 'br-est-df' || n.includes('brasiliense')) return { src: '/trophies/state-df.png', kind: 'flag' }
  if (s === 'br-est-ma' || n.includes('maranhense')) return { src: '/trophies/state-ma.png', kind: 'flag' }
  if (s === 'br-est-pb' || n.includes('paraibano')) return { src: '/trophies/state-pb.png', kind: 'flag' }
  if (s === 'br-est-se' || n.includes('sergipano')) return { src: '/trophies/state-se.png', kind: 'flag' }
  if (s === 'br-est-pi' || n.includes('piauiense')) return { src: '/trophies/state-pi.png', kind: 'flag' }
  if (s === 'br-est-es' || n.includes('capixaba')) return { src: '/trophies/state-es.png', kind: 'flag' }
  if (s === 'br-est-to' || n.includes('tocantinense')) return { src: '/trophies/state-to.png', kind: 'flag' }
  if (s === 'br-est-ac' || n.includes('acreano')) return { src: '/trophies/state-ac.png', kind: 'flag' }
  if (s === 'br-est-ro' || n.includes('rondoniense')) return { src: '/trophies/state-ro.png', kind: 'flag' }
  if (s === 'br-est-rr' || n.includes('roraimense')) return { src: '/trophies/state-rr.png', kind: 'flag' }
  if (s === 'br-est-ap' || n.includes('amapaense')) return { src: '/trophies/state-ap.png', kind: 'flag' }

  // Demais Ligas Mundiais
  if (n === 'serie a') return { src: '/trophies/serie-a-it.png', kind: 'logo' }
  if (n.includes('bundesliga')) return { src: '/trophies/bundesliga.png', kind: 'logo' }
  if (n.includes('ligue 1')) return { src: '/trophies/ligue-1.png', kind: 'logo' }
  if (n.includes('eredivisie')) return { src: '/trophies/eredivisie.png', kind: 'logo' }
  if (n.includes('primeira liga')) return { src: '/trophies/primeira-liga.png', kind: 'logo' }
  if (n.includes('liga profesional')) return { src: '/trophies/argentina.png', kind: 'logo' }
  if (n.includes('major league soccer')) return { src: '/trophies/mls.png', kind: 'logo' }
  if (n.includes('saudi pro league')) return { src: '/trophies/saudi.png', kind: 'logo' }
  if (n.includes('liga mx')) return { src: '/trophies/ligamx.png', kind: 'logo' }
  if (n.includes('j1 league')) return { src: '/trophies/j1.png', kind: 'logo' }
  if (n.includes('primera a')) return { src: '/trophies/colombia.png', kind: 'logo' }
  if (n.includes('(uru)')) return { src: '/trophies/uruguai.png', kind: 'logo' }
  if (n.includes('(chi)')) return { src: '/trophies/chile.png', kind: 'logo' }

  return null
}

/** Medalhão circular dourado premium para a Cerimônia da Bola de Ouro */
function BallonDorMedallion({ className }: { className: string }) {
  return (
    <div
      className={`${className} relative rounded-full bg-gradient-to-b from-amber-300/20 via-amber-500/10 to-black/70 ring-2 ring-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.3)] flex items-center justify-center p-1.5`}
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full drop-shadow-[0_2px_6px_rgba(251,191,36,0.55)]">
        <defs>
          <radialGradient id="ballonGold" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="45%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#92400e" />
          </radialGradient>
          <linearGradient id="pedestalGold" x1="16" y1="42" x2="48" y2="58" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fde047" />
            <stop offset="1" stopColor="#b45309" />
          </linearGradient>
        </defs>
        {/* Halo de louros */}
        <path d="M12 36C10 24 16 14 24 11" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" opacity="0.8" />
        <path d="M52 36C54 24 48 14 40 11" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" opacity="0.8" />
        {/* Esfera da Bola de Ouro */}
        <circle cx="32" cy="25" r="14" fill="url(#ballonGold)" stroke="#fef9c3" strokeWidth="1.2" />
        {/* Gomos geométricos da bola */}
        <polygon points="32,17 37,21 35,27 29,27 27,21" fill="#78350f" fillOpacity="0.45" />
        <path d="M32 11V17M37 21L44 19M35 27L40 34M29 27L24 34M27 21L20 19" stroke="#fef3c7" strokeWidth="1" strokeOpacity="0.65" />
        {/* Base de pirita / cristal */}
        <path d="M23 41L27 38H37L41 41L44 53H20L23 41Z" fill="url(#pedestalGold)" stroke="#fef08a" strokeWidth="0.9" />
        <rect x="26" y="45" width="12" height="3.5" rx="1" fill="#451a03" fillOpacity="0.55" />
      </svg>
    </div>
  )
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
  const s = (slug || '').toLowerCase()
  const n = (name || '').toLowerCase()

  if (s === 'ballon-dor' || n.includes('bola de ouro') || n.includes('ballon')) {
    return <BallonDorMedallion className={className} />
  }

  const asset = resolveTrophyAsset(slug, name)

  if (asset) {
    if (asset.kind === 'flag') {
      return (
        <div
          className={`${className} rounded-xl bg-gradient-to-b from-white to-slate-100 border border-white/80 p-1.5 flex items-center justify-center overflow-hidden shadow-md`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset.src}
            alt={name || slug}
            loading="lazy"
            className="w-full h-full object-contain rounded-[4px]"
          />
        </div>
      )
    }

    return (
      <div
        className={`${className} relative rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-white/80 p-2 flex items-center justify-center overflow-hidden shadow-md`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.src}
          alt={name || slug}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </div>
    )
  }

  const isGold =
    s.includes('champions') ||
    s.includes('libertadores') ||
    s.includes('world') ||
    s.includes('copa-do-mundo') ||
    s.includes('confederacoes') ||
    s.includes('finalissima') ||
    s.includes('serie-a') ||
    s.includes('premier') ||
    s.includes('laliga')

  const isNationalTrophy =
    s.includes('fifa-world-cup') ||
    s.includes('fifa-womens-world-cup') ||
    s.includes('copa-america') ||
    s.includes('uefa-euro') ||
    s.includes('uefa-nations-league') ||
    s.includes('copa-das-confederacoes') ||
    s.includes('finalissima') ||
    s.includes('afcon') ||
    s.includes('wafcon') ||
    s.includes('gold-cup') ||
    s.includes('asian-cup') ||
    s.includes('ofc-nations-cup')

  const primary = isGold ? '#facc15' : '#e2e8f0'
  const secondary = isGold ? '#b45309' : '#64748b'

  if (isNationalTrophy) {
    return (
      <div className={`${className} relative rounded-2xl bg-gradient-to-b from-amber-50 to-slate-100 border border-amber-300/70 p-2 flex items-center justify-center shadow-md`}>
        <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-sm" aria-hidden="true">
          <defs>
            <linearGradient id={`nat-${slug}`} x1="16" y1="6" x2="48" y2="58" gradientUnits="userSpaceOnUse">
              <stop stopColor={isGold ? '#fde047' : '#f1f5f9'} />
              <stop offset="0.55" stopColor={isGold ? '#eab308' : '#cbd5e1'} />
              <stop offset="1" stopColor={isGold ? '#92400e' : '#475569'} />
            </linearGradient>
          </defs>
          {s.includes('world-cup') ? (
            <>
              <circle cx="32" cy="18" r="11" fill={`url(#nat-${slug})`} />
              <path d="M23 18C26 14 38 14 41 18" stroke="#fef9c3" strokeWidth="1.6" />
              <path d="M26 27C25 36 27 42 25 49H39C37 42 39 36 38 27" fill={`url(#nat-${slug})`} />
              <rect x="20" y="49" width="24" height="5" rx="2" fill="#065f46" />
              <rect x="18" y="54" width="28" height="4" rx="1.5" fill={secondary} />
            </>
          ) : (
            <>
              <path d="M16 14H8C8 26 13 32 20 33" stroke={`url(#nat-${slug})`} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M48 14H56C56 26 51 32 44 33" stroke={`url(#nat-${slug})`} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M17 10H47V24C47 34 40 41 32 41C24 41 17 34 17 24V10Z" fill={`url(#nat-${slug})`} />
              <rect x="29" y="41" width="6" height="9" fill={secondary} />
              <path d="M19 50H45L47 57H17L19 50Z" fill={`url(#nat-${slug})`} />
              <circle cx="32" cy="23" r="5" fill="#0f172a" fillOpacity="0.22" />
            </>
          )}
        </svg>
      </div>
    )
  }

  return (
    <div className={`${className} rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-white/80 p-2 flex items-center justify-center shadow-md`}>
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" aria-hidden="true">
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
    </div>
  )
}
