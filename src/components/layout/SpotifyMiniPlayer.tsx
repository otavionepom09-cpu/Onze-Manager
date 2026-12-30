'use client'

import { useEffect, useState } from 'react'
import { Link2, Maximize2, Minus, Music2, X } from 'lucide-react'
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

  const uriMatch = input.match(/^spotify:(playlist|album|track|artist|episode|show):([a-zA-Z0-9]+)$/)
  if (uriMatch) {
    return `https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator&theme=0`
  }

  const urlMatch = input.match(
    /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(playlist|album|track|artist|episode|show)\/([a-zA-Z0-9]+)/i
  )
  if (urlMatch) {
    return `https://open.spotify.com/embed/${urlMatch[1].toLowerCase()}/${urlMatch[2]}?utm_source=generator&theme=0`
  }

  return null
}

export function SpotifyMiniPlayer({ variant = 'sidebar' }: { variant?: 'sidebar' | 'floating' }) {
  const [mounted, setMounted] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [showLinkPanel, setShowLinkPanel] = useState(false)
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
    setShowLinkPanel(false)
    try {
      window.localStorage.setItem(STORAGE_KEY, converted)
    } catch {
      // ignore
    }
  }

  const isSidebar = variant === 'sidebar'

  // Botão quando desligado
  if (!mounted) {
    if (isSidebar) {
      return (
        <button
          type="button"
          onClick={() => {
            setMounted(true)
            setCollapsed(false)
          }}
          title="Abrir Spotify no jogo (você pode minimizar e a música continua tocando!)"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1DB954]/15 hover:bg-[#1DB954]/25 border border-[#1DB954]/35 text-[#1DB954] font-bold text-xs transition-all"
        >
          <Music2 className="h-4 w-4 shrink-0" />
          <span className="truncate">Spotify</span>
        </button>
      )
    }

    return (
      <button
        type="button"
        onClick={() => {
          setMounted(true)
          setCollapsed(false)
        }}
        title="Abrir Spotify no jogo"
        className="fixed bottom-16 left-3 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-[11px] shadow-lg shadow-[#1DB954]/25 transition-all"
      >
        <Music2 className="h-3.5 w-3.5" />
        <span>Spotify</span>
      </button>
    )
  }

  return (
    <>
      {/* Pílula compacta quando minimizado — música continua tocando sem interrupção */}
      {collapsed && (
        <div
          className={
            isSidebar
              ? 'w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#1DB954]/45 bg-[#1DB954]/10'
              : 'fixed bottom-16 left-3 z-40 flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full border border-[#1DB954]/50 bg-[#0b1120]/95 backdrop-blur-xl shadow-xl'
          }
        >
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expandir player do Spotify"
            className="flex items-center gap-1.5 text-[11px] font-bold text-white hover:text-[#1DB954] transition-colors min-w-0"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1DB954] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1DB954]" />
            </span>
            <Music2 className="h-3.5 w-3.5 text-[#1DB954] shrink-0" />
            <span className="truncate">Spotify • Tocando</span>
          </button>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expandir"
              className="p-1 rounded text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMounted(false)
                setCollapsed(false)
                setShowLinkPanel(false)
              }}
              title="Desligar Spotify"
              className="p-1 rounded text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/*
        O container do iframe NUNCA é desmontado ao minimizar:
        quando collapsed=true, fica fora da viewport com opacity-0 (sem display:none),
        garantindo que o áudio continue tocando!
      */}
      <div
        className={
          collapsed
            ? 'fixed -left-[9999px] bottom-0 w-[232px] h-[80px] opacity-0 pointer-events-none overflow-hidden'
            : isSidebar
            ? 'w-full rounded-xl border border-[#1DB954]/40 bg-[#0b1120]/95 shadow-lg overflow-hidden'
            : 'fixed bottom-16 left-3 z-40 w-[256px] max-w-[calc(100vw-1.5rem)] rounded-xl border border-[#1DB954]/40 bg-[#0b1120]/95 backdrop-blur-xl shadow-2xl overflow-hidden'
        }
      >
        {/* Header fininho */}
        <div className="px-2.5 py-1.5 bg-[#1DB954]/15 border-b border-white/10 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Music2 className="h-3.5 w-3.5 text-[#1DB954] shrink-0" />
            <span className="text-[11px] font-black text-white truncate">Spotify</span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowLinkPanel((v) => !v)}
              title="Trocar playlist ou colar link do Spotify"
              className={`p-1 rounded-md transition-colors ${
                showLinkPanel
                  ? 'text-[#1DB954] bg-[#1DB954]/15'
                  : 'text-muted-foreground hover:text-white hover:bg-white/10'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCollapsed(true)
                setShowLinkPanel(false)
              }}
              title="Minimizar para o canto (continua tocando!)"
              className="p-1 rounded-md text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMounted(false)
                setCollapsed(false)
                setShowLinkPanel(false)
              }}
              title="Desligar player"
              className="p-1 rounded-md text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Painel opcional para colar link ou trocar preset */}
        {showLinkPanel && !collapsed && (
          <div className="p-2 space-y-1.5 border-b border-white/10">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                applyUrl(linkInput)
              }}
              className="flex items-center gap-1"
            >
              <Input
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Cole o link do Spotify..."
                className="h-7 text-[11px] bg-background/60 px-2"
              />
              <Button
                type="submit"
                size="sm"
                className="h-7 px-2 bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-[11px] shrink-0"
              >
                OK
              </Button>
            </form>

            {error && <p className="text-[10px] text-red-400">{error}</p>}

            <div className="flex flex-wrap gap-1">
              {PRESET_PLAYLISTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyUrl(p.url)}
                  className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-slate-200 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/*
          No modo sidebar (229px úteis), o embed oficial do Spotify precisa de 300px
          para exibir o botão circular de Play/Pause sem cortar. Aplicamos escala
          proporcional (0.76 → 228x61px) para caber perfeitamente com todos os botões!
        */}
        {isSidebar ? (
          <div className="h-[62px] w-full overflow-hidden bg-black/40 relative">
            <div className="w-[300px] h-[80px] origin-top-left scale-[0.76]">
              <iframe
                src={embedUrl}
                width="300"
                height="80"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="border-0 block"
                title="Spotify Player"
              />
            </div>
          </div>
        ) : (
          <div className="h-[80px] overflow-hidden bg-black/40">
            <iframe
              src={embedUrl}
              width="100%"
              height={80}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="border-0 block"
              title="Spotify Player"
            />
          </div>
        )}
      </div>
    </>
  )
}
