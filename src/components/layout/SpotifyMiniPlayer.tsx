'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Link2, Music2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const STORAGE_KEY = 'onze_spotify_embed_url_v1'

const PRESET_PLAYLISTS = [
  {
    label: '🏆 Clima de Jogo',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DXdxcBWuJkbcy',
  },
  {
    label: '🎧 Foco Tático',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6',
  },
  {
    label: '🇧🇷 Resenha BR',
    url: 'https://open.spotify.com/playlist/37i9dQZF1DX0FOF1IUWK1W',
  },
]

/**
 * Converte qualquer link do Spotify (playlist, álbum, faixa, artista, episódio ou URI)
 * para a URL oficial do Embed Player do Spotify.
 */
function toSpotifyEmbedUrl(rawInput: string): string | null {
  const input = rawInput.trim()
  if (!input) return null

  // URI no formato spotify:playlist:ID
  const uriMatch = input.match(/^spotify:(playlist|album|track|artist|episode|show):([a-zA-Z0-9]+)$/)
  if (uriMatch) {
    return `https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator&theme=0`
  }

  // URL web https://open.spotify.com/(intl-pt/)?(embed/)?(playlist|album|track|artist|episode|show)/ID
  const urlMatch = input.match(
    /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(playlist|album|track|artist|episode|show)\/([a-zA-Z0-9]+)/i
  )
  if (urlMatch) {
    return `https://open.spotify.com/embed/${urlMatch[1].toLowerCase()}/${urlMatch[2]}?utm_source=generator&theme=0`
  }

  return null
}

export function SpotifyMiniPlayer() {
  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [embedUrl, setEmbedUrl] = useState<string>(
    toSpotifyEmbedUrl(PRESET_PLAYLISTS[0].url) || ''
  )
  const [linkInput, setLinkInput] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved && saved.includes('open.spotify.com/embed/')) {
        setEmbedUrl(saved)
      }
    } catch {
      // ignore
    }
  }, [])

  const applyUrl = (raw: string) => {
    const converted = toSpotifyEmbedUrl(raw)
    if (!converted) {
      setError('Link inválido. Cole um link de playlist, álbum ou música do Spotify.')
      return
    }
    setError(null)
    setEmbedUrl(converted)
    setLinkInput('')
    try {
      window.localStorage.setItem(STORAGE_KEY, converted)
    } catch {
      // ignore
    }
  }

  // Botão discreto flutuante quando fechado
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Abrir Spotify no jogo (a música continua tocando enquanto você joga!)"
        className="fixed bottom-16 md:bottom-4 left-4 z-40 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-xs shadow-xl shadow-[#1DB954]/25 transition-all hover:scale-105 active:scale-95"
      >
        <Music2 className="h-4 w-4" />
        <span className="hidden sm:inline">Spotify</span>
      </button>
    )
  }

  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-40 w-[320px] sm:w-[350px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#1DB954]/40 bg-[#0b1120]/95 backdrop-blur-xl shadow-2xl overflow-hidden">
      {/* Barra superior do Mini-Player */}
      <div className="px-3.5 py-2 bg-[#1DB954]/15 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Music2 className="h-4 w-4 text-[#1DB954] shrink-0" />
          <span className="text-xs font-black text-white truncate">Spotify no Onze Manager</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? 'Expandir player' : 'Minimizar (continua tocando!)'}
            className="p-1 rounded-md text-muted-foreground hover:text-white hover:bg-white/10"
          >
            {minimized ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="Fechar player"
            className="p-1 rounded-md text-muted-foreground hover:text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Controles para colar a própria playlist do usuário (escondidos ao minimizar, mantendo o iframe vivo!) */}
      {!minimized && (
        <div className="p-3 space-y-2 border-b border-white/10">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              applyUrl(linkInput)
            }}
            className="flex items-center gap-1.5"
          >
            <Input
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="Cole o link da sua playlist/música..."
              className="h-8 text-xs bg-background/60"
            />
            <Button
              type="submit"
              size="sm"
              className="h-8 px-2.5 bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-xs shrink-0 gap-1"
            >
              <Link2 className="h-3.5 w-3.5" />
              Conectar
            </Button>
          </form>

          {error && <p className="text-[11px] text-red-400">{error}</p>}

          <div className="flex flex-wrap gap-1">
            {PRESET_PLAYLISTS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyUrl(p.url)}
                className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-slate-200 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Iframe oficial do Spotify — permanece montado ao minimizar e ao navegar entre telas do jogo! */}
      <div className={minimized ? 'h-[80px] overflow-hidden' : 'p-2'}>
        <iframe
          src={embedUrl}
          width="100%"
          height={minimized ? 80 : 152}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="rounded-xl border-0"
          title="Spotify Player"
        />
      </div>
    </div>
  )
}
