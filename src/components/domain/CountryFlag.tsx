'use client'

import { useState } from 'react'

/**
 * Mapa completo de códigos FIFA / ISO-3 / ISO-2 para códigos flagcdn (ISO 3166-1 alpha-2 + subdivisões UK).
 * Cobre todos os 40 países do universo Onze Manager (16 jogáveis + 24 continentais).
 */
const CODE_TO_FLAGCDN: Record<string, { iso: string; label: string }> = {
  // 16 Países Jogáveis
  BRA: { iso: 'br', label: 'Brasil' },
  BR: { iso: 'br', label: 'Brasil' },
  ESP: { iso: 'es', label: 'Espanha' },
  ES: { iso: 'es', label: 'Espanha' },
  ENG: { iso: 'gb-eng', label: 'Inglaterra' },
  'GB-ENG': { iso: 'gb-eng', label: 'Inglaterra' },
  GB: { iso: 'gb-eng', label: 'Inglaterra' },
  ITA: { iso: 'it', label: 'Itália' },
  IT: { iso: 'it', label: 'Itália' },
  GER: { iso: 'de', label: 'Alemanha' },
  DEU: { iso: 'de', label: 'Alemanha' },
  DE: { iso: 'de', label: 'Alemanha' },
  FRA: { iso: 'fr', label: 'França' },
  FR: { iso: 'fr', label: 'França' },
  POR: { iso: 'pt', label: 'Portugal' },
  PRT: { iso: 'pt', label: 'Portugal' },
  PT: { iso: 'pt', label: 'Portugal' },
  NED: { iso: 'nl', label: 'Países Baixos' },
  NLD: { iso: 'nl', label: 'Países Baixos' },
  NL: { iso: 'nl', label: 'Países Baixos' },
  ARG: { iso: 'ar', label: 'Argentina' },
  AR: { iso: 'ar', label: 'Argentina' },
  MEX: { iso: 'mx', label: 'México' },
  MX: { iso: 'mx', label: 'México' },
  USA: { iso: 'us', label: 'Estados Unidos' },
  US: { iso: 'us', label: 'Estados Unidos' },
  KSA: { iso: 'sa', label: 'Arábia Saudita' },
  SAU: { iso: 'sa', label: 'Arábia Saudita' },
  SA: { iso: 'sa', label: 'Arábia Saudita' },
  COL: { iso: 'co', label: 'Colômbia' },
  CO: { iso: 'co', label: 'Colômbia' },
  URU: { iso: 'uy', label: 'Uruguai' },
  URY: { iso: 'uy', label: 'Uruguai' },
  UY: { iso: 'uy', label: 'Uruguai' },
  CHI: { iso: 'cl', label: 'Chile' },
  CHL: { iso: 'cl', label: 'Chile' },
  CL: { iso: 'cl', label: 'Chile' },
  JPN: { iso: 'jp', label: 'Japão' },
  JP: { iso: 'jp', label: 'Japão' },

  // 24 Países Continentais (CONMEBOL, UEFA, FIFA)
  ECU: { iso: 'ec', label: 'Equador' },
  EC: { iso: 'ec', label: 'Equador' },
  PAR: { iso: 'py', label: 'Paraguai' },
  PRY: { iso: 'py', label: 'Paraguai' },
  PY: { iso: 'py', label: 'Paraguai' },
  PER: { iso: 'pe', label: 'Peru' },
  PE: { iso: 'pe', label: 'Peru' },
  BOL: { iso: 'bo', label: 'Bolívia' },
  BO: { iso: 'bo', label: 'Bolívia' },
  VEN: { iso: 've', label: 'Venezuela' },
  VE: { iso: 've', label: 'Venezuela' },
  BEL: { iso: 'be', label: 'Bélgica' },
  BE: { iso: 'be', label: 'Bélgica' },
  SCO: { iso: 'gb-sct', label: 'Escócia' },
  'GB-SCT': { iso: 'gb-sct', label: 'Escócia' },
  TUR: { iso: 'tr', label: 'Turquia' },
  TR: { iso: 'tr', label: 'Turquia' },
  AUT: { iso: 'at', label: 'Áustria' },
  AT: { iso: 'at', label: 'Áustria' },
  SUI: { iso: 'ch', label: 'Suíça' },
  CHE: { iso: 'ch', label: 'Suíça' },
  CH: { iso: 'ch', label: 'Suíça' },
  GRE: { iso: 'gr', label: 'Grécia' },
  GR: { iso: 'gr', label: 'Grécia' },
  CZE: { iso: 'cz', label: 'República Tcheca' },
  CZ: { iso: 'cz', label: 'República Tcheca' },
  UKR: { iso: 'ua', label: 'Ucrânia' },
  UA: { iso: 'ua', label: 'Ucrânia' },
  CRO: { iso: 'hr', label: 'Croácia' },
  HR: { iso: 'hr', label: 'Croácia' },
  SRB: { iso: 'rs', label: 'Sérvia' },
  RS: { iso: 'rs', label: 'Sérvia' },
  DEN: { iso: 'dk', label: 'Dinamarca' },
  DNK: { iso: 'dk', label: 'Dinamarca' },
  DK: { iso: 'dk', label: 'Dinamarca' },
  NOR: { iso: 'no', label: 'Noruega' },
  NO: { iso: 'no', label: 'Noruega' },
  SWE: { iso: 'se', label: 'Suécia' },
  SE: { iso: 'se', label: 'Suécia' },
  POL: { iso: 'pl', label: 'Polônia' },
  PL: { iso: 'pl', label: 'Polônia' },
  ROU: { iso: 'ro', label: 'Romênia' },
  RO: { iso: 'ro', label: 'Romênia' },
  HUN: { iso: 'hu', label: 'Hungria' },
  HU: { iso: 'hu', label: 'Hungria' },
  EGY: { iso: 'eg', label: 'Egito' },
  EG: { iso: 'eg', label: 'Egito' },
  MAR: { iso: 'ma', label: 'Marrocos' },
  MA: { iso: 'ma', label: 'Marrocos' },
  RSA: { iso: 'za', label: 'África do Sul' },
  ZAF: { iso: 'za', label: 'África do Sul' },
  ZA: { iso: 'za', label: 'África do Sul' },
}

export function CountryFlag({ code, className = 'w-12 h-8' }: { code?: string | null; className?: string }) {
  const [imgError, setImgError] = useState(false)
  const c = (code || '').trim().toUpperCase()
  const entry = CODE_TO_FLAGCDN[c]

  if (entry && !imgError) {
    return (
      <img
        src={`https://flagcdn.com/w80/${entry.iso}.png`}
        srcSet={`https://flagcdn.com/w160/${entry.iso}.png 2x`}
        alt={entry.label}
        title={entry.label}
        loading="lazy"
        onError={() => setImgError(true)}
        className={`rounded-md object-cover shadow-md ring-1 ring-white/15 shrink-0 ${className}`}
      />
    )
  }

  return (
    <div
      className={`rounded-md bg-slate-800 border border-white/15 flex items-center justify-center text-[10px] font-black text-white shrink-0 ${className}`}
    >
      {c.slice(0, 3) || '🌍'}
    </div>
  )
}
