'use client'

import { useState } from 'react'

/**
 * Mapa completo de códigos FIFA / ISO-3 / ISO-2 para códigos flagcdn (ISO 3166-1 alpha-2 + subdivisões UK).
 * Cobre todas as ~100 seleções FIFA e clubes das 6 confederações no universo Onze Manager.
 */
const CODE_TO_FLAGCDN: Record<string, { iso: string; label: string }> = {
  // CONMEBOL (10/10)
  BRA: { iso: 'br', label: 'Brasil' }, BR: { iso: 'br', label: 'Brasil' },
  ARG: { iso: 'ar', label: 'Argentina' }, AR: { iso: 'ar', label: 'Argentina' },
  URU: { iso: 'uy', label: 'Uruguai' }, URY: { iso: 'uy', label: 'Uruguai' }, UY: { iso: 'uy', label: 'Uruguai' },
  COL: { iso: 'co', label: 'Colômbia' }, CO: { iso: 'co', label: 'Colômbia' },
  CHI: { iso: 'cl', label: 'Chile' }, CHL: { iso: 'cl', label: 'Chile' }, CL: { iso: 'cl', label: 'Chile' },
  ECU: { iso: 'ec', label: 'Equador' }, EC: { iso: 'ec', label: 'Equador' },
  PAR: { iso: 'py', label: 'Paraguai' }, PRY: { iso: 'py', label: 'Paraguai' }, PY: { iso: 'py', label: 'Paraguai' },
  PER: { iso: 'pe', label: 'Peru' }, PE: { iso: 'pe', label: 'Peru' },
  BOL: { iso: 'bo', label: 'Bolívia' }, BO: { iso: 'bo', label: 'Bolívia' },
  VEN: { iso: 've', label: 'Venezuela' }, VE: { iso: 've', label: 'Venezuela' },

  // UEFA (~38)
  ESP: { iso: 'es', label: 'Espanha' }, ES: { iso: 'es', label: 'Espanha' },
  ENG: { iso: 'gb-eng', label: 'Inglaterra' }, 'GB-ENG': { iso: 'gb-eng', label: 'Inglaterra' }, GB: { iso: 'gb-eng', label: 'Inglaterra' },
  FRA: { iso: 'fr', label: 'França' }, FR: { iso: 'fr', label: 'França' },
  GER: { iso: 'de', label: 'Alemanha' }, DEU: { iso: 'de', label: 'Alemanha' }, DE: { iso: 'de', label: 'Alemanha' },
  ITA: { iso: 'it', label: 'Itália' }, IT: { iso: 'it', label: 'Itália' },
  POR: { iso: 'pt', label: 'Portugal' }, PRT: { iso: 'pt', label: 'Portugal' }, PT: { iso: 'pt', label: 'Portugal' },
  NED: { iso: 'nl', label: 'Países Baixos' }, NLD: { iso: 'nl', label: 'Países Baixos' }, NL: { iso: 'nl', label: 'Países Baixos' },
  BEL: { iso: 'be', label: 'Bélgica' }, BE: { iso: 'be', label: 'Bélgica' },
  CRO: { iso: 'hr', label: 'Croácia' }, HR: { iso: 'hr', label: 'Croácia' },
  SUI: { iso: 'ch', label: 'Suíça' }, CHE: { iso: 'ch', label: 'Suíça' }, CH: { iso: 'ch', label: 'Suíça' },
  AUT: { iso: 'at', label: 'Áustria' }, AT: { iso: 'at', label: 'Áustria' },
  DEN: { iso: 'dk', label: 'Dinamarca' }, DNK: { iso: 'dk', label: 'Dinamarca' }, DK: { iso: 'dk', label: 'Dinamarca' },
  SWE: { iso: 'se', label: 'Suécia' }, SE: { iso: 'se', label: 'Suécia' },
  NOR: { iso: 'no', label: 'Noruega' }, NO: { iso: 'no', label: 'Noruega' },
  POL: { iso: 'pl', label: 'Polônia' }, PL: { iso: 'pl', label: 'Polônia' },
  UKR: { iso: 'ua', label: 'Ucrânia' }, UA: { iso: 'ua', label: 'Ucrânia' },
  TUR: { iso: 'tr', label: 'Turquia' }, TR: { iso: 'tr', label: 'Turquia' },
  SRB: { iso: 'rs', label: 'Sérvia' }, RS: { iso: 'rs', label: 'Sérvia' },
  CZE: { iso: 'cz', label: 'República Tcheca' }, CZ: { iso: 'cz', label: 'República Tcheca' },
  HUN: { iso: 'hu', label: 'Hungria' }, HU: { iso: 'hu', label: 'Hungria' },
  ROU: { iso: 'ro', label: 'Romênia' }, RO: { iso: 'ro', label: 'Romênia' },
  GRE: { iso: 'gr', label: 'Grécia' }, GR: { iso: 'gr', label: 'Grécia' },
  SCO: { iso: 'gb-sct', label: 'Escócia' }, 'GB-SCT': { iso: 'gb-sct', label: 'Escócia' },
  WAL: { iso: 'gb-wls', label: 'País de Gales' },
  NIR: { iso: 'gb-nir', label: 'Irlanda do Norte' },
  IRL: { iso: 'ie', label: 'Irlanda' }, IE: { iso: 'ie', label: 'Irlanda' },
  SVK: { iso: 'sk', label: 'Eslováquia' }, SK: { iso: 'sk', label: 'Eslováquia' },
  SVN: { iso: 'si', label: 'Eslovênia' }, SI: { iso: 'si', label: 'Eslovênia' },
  FIN: { iso: 'fi', label: 'Finlândia' }, FI: { iso: 'fi', label: 'Finlândia' },
  ISL: { iso: 'is', label: 'Islândia' }, IS: { iso: 'is', label: 'Islândia' },
  BIH: { iso: 'ba', label: 'Bósnia e Herzegovina' },
  GEO: { iso: 'ge', label: 'Geórgia' },
  ALB: { iso: 'al', label: 'Albânia' },
  MKD: { iso: 'mk', label: 'Macedônia do Norte' },
  MNE: { iso: 'me', label: 'Montenegro' },
  BUL: { iso: 'bg', label: 'Bulgária' },
  ISR: { iso: 'il', label: 'Israel' },
  KOS: { iso: 'xk', label: 'Kosovo' },

  // CAF — África (~20)
  MAR: { iso: 'ma', label: 'Marrocos' }, MA: { iso: 'ma', label: 'Marrocos' },
  SEN: { iso: 'sn', label: 'Senegal' }, SN: { iso: 'sn', label: 'Senegal' },
  EGY: { iso: 'eg', label: 'Egito' }, EG: { iso: 'eg', label: 'Egito' },
  NGA: { iso: 'ng', label: 'Nigéria' }, NG: { iso: 'ng', label: 'Nigéria' },
  CIV: { iso: 'ci', label: 'Costa do Marfim' }, CI: { iso: 'ci', label: 'Costa do Marfim' },
  ALG: { iso: 'dz', label: 'Argélia' }, DZ: { iso: 'dz', label: 'Argélia' },
  TUN: { iso: 'tn', label: 'Tunísia' }, TN: { iso: 'tn', label: 'Tunísia' },
  CMR: { iso: 'cm', label: 'Camarões' }, CM: { iso: 'cm', label: 'Camarões' },
  MLI: { iso: 'ml', label: 'Mali' }, ML: { iso: 'ml', label: 'Mali' },
  COD: { iso: 'cd', label: 'RD Congo' }, CD: { iso: 'cd', label: 'RD Congo' },
  RSA: { iso: 'za', label: 'África do Sul' }, ZAF: { iso: 'za', label: 'África do Sul' }, ZA: { iso: 'za', label: 'África do Sul' },
  GHA: { iso: 'gh', label: 'Gana' }, GH: { iso: 'gh', label: 'Gana' },
  BFA: { iso: 'bf', label: 'Burkina Faso' },
  GUI: { iso: 'gn', label: 'Guiné' },
  CPV: { iso: 'cv', label: 'Cabo Verde' },
  ANG: { iso: 'ao', label: 'Angola' },
  GAB: { iso: 'ga', label: 'Gabão' },
  ZAM: { iso: 'zm', label: 'Zâmbia' },
  UGA: { iso: 'ug', label: 'Uganda' },
  MOZ: { iso: 'mz', label: 'Moçambique' },

  // CONCACAF (~12)
  USA: { iso: 'us', label: 'Estados Unidos' }, US: { iso: 'us', label: 'Estados Unidos' },
  MEX: { iso: 'mx', label: 'México' }, MX: { iso: 'mx', label: 'México' },
  CAN: { iso: 'ca', label: 'Canadá' }, CA: { iso: 'ca', label: 'Canadá' },
  PAN: { iso: 'pa', label: 'Panamá' }, PA: { iso: 'pa', label: 'Panamá' },
  CRC: { iso: 'cr', label: 'Costa Rica' }, CR: { iso: 'cr', label: 'Costa Rica' },
  JAM: { iso: 'jm', label: 'Jamaica' }, JM: { iso: 'jm', label: 'Jamaica' },
  HON: { iso: 'hn', label: 'Honduras' }, HN: { iso: 'hn', label: 'Honduras' },
  SLV: { iso: 'sv', label: 'El Salvador' },
  GUA: { iso: 'gt', label: 'Guatemala' },
  TRI: { iso: 'tt', label: 'Trinidad e Tobago' },
  HAI: { iso: 'ht', label: 'Haiti' },
  CUW: { iso: 'cw', label: 'Curaçao' },

  // AFC — Ásia (~16)
  JPN: { iso: 'jp', label: 'Japão' }, JP: { iso: 'jp', label: 'Japão' },
  KOR: { iso: 'kr', label: 'Coreia do Sul' }, KR: { iso: 'kr', label: 'Coreia do Sul' },
  IRN: { iso: 'ir', label: 'Irã' }, IR: { iso: 'ir', label: 'Irã' },
  AUS: { iso: 'au', label: 'Austrália' }, AU: { iso: 'au', label: 'Austrália' },
  QAT: { iso: 'qa', label: 'Catar' }, QA: { iso: 'qa', label: 'Catar' },
  KSA: { iso: 'sa', label: 'Arábia Saudita' }, SAU: { iso: 'sa', label: 'Arábia Saudita' }, SA: { iso: 'sa', label: 'Arábia Saudita' },
  IRQ: { iso: 'iq', label: 'Iraque' },
  UZB: { iso: 'uz', label: 'Uzbequistão' },
  UAE: { iso: 'ae', label: 'Emirados Árabes' },
  JOR: { iso: 'jo', label: 'Jordânia' },
  OMA: { iso: 'om', label: 'Omã' },
  BHR: { iso: 'bh', label: 'Bahrein' },
  CHN: { iso: 'cn', label: 'China' }, CN: { iso: 'cn', label: 'China' },
  IDN: { iso: 'id', label: 'Indonésia' },
  THA: { iso: 'th', label: 'Tailândia' },
  VIE: { iso: 'vn', label: 'Vietnã' },

  // OFC — Oceania (~4)
  NZL: { iso: 'nz', label: 'Nova Zelândia' }, NZ: { iso: 'nz', label: 'Nova Zelândia' },
  FIJ: { iso: 'fj', label: 'Fiji' },
  NCL: { iso: 'nc', label: 'Nova Caledônia' },
  TAH: { iso: 'pf', label: 'Taiti' },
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
