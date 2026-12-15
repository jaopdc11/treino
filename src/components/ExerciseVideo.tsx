import { useEffect, useRef, useState } from 'react'
import type { ExerciseVideo as Video } from '../domain/types'

interface YTPlayer {
  mute(): void
  playVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  destroy(): void
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      width?: string
      height?: string
      playerVars: Record<string, number | string>
      events: {
        onReady?: (e: { target: YTPlayer }) => void
        onStateChange?: (e: { data: number; target: YTPlayer }) => void
        onError?: () => void
      }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const ENDED = 0
let loading: Promise<YTNamespace> | null = null

/** Loads the YouTube IFrame API once per page. */
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  loading ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT!)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => {
      loading = null
      reject(new Error('youtube api'))
    }
    document.head.appendChild(s)
  })
  return loading
}

/** Muted execution clip that loops between `start` and `end`. */
export default function ExerciseVideo({ video, title }: { video: Video; title: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let player: YTPlayer | null = null
    let gone = false
    const start = video.start ?? 0
    loadApi()
      .then((YT) => {
        if (gone || !host.current) return
        const vars: Record<string, number | string> = {
          autoplay: 1,
          mute: 1,
          controls: 0,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          disablekb: 1,
          iv_load_policy: 3,
          start,
        }
        if (video.end != null) vars.end = video.end
        player = new YT.Player(host.current, {
          videoId: video.youtube_id,
          width: '100%',
          height: '100%',
          playerVars: vars,
          events: {
            onReady: (e) => {
              e.target.mute()
              e.target.playVideo()
            },
            onStateChange: (e) => {
              if (e.data === ENDED) {
                e.target.seekTo(start, true)
                e.target.playVideo()
              }
            },
            onError: () => setFailed(true),
          },
        })
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
      player?.destroy()
    }
  }, [video.youtube_id, video.start, video.end])

  return (
    <div className="well overflow-hidden p-0">
      {failed ? (
        <p className="px-3 py-6 text-center text-sm text-fg-muted">Não foi possível carregar o vídeo de execução.</p>
      ) : (
        <div
          className={`relative bg-black ${video.vertical ? 'mx-auto h-[min(60vh,440px)] aspect-[9/16]' : 'w-full aspect-video'}`}
          aria-label={`Execução de ${title}`}
        >
          <div className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full">
            <div ref={host} />
          </div>
        </div>
      )}
    </div>
  )
}
