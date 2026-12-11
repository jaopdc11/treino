import { FingerprintPattern } from 'lucide-react'
import { useEffect, useRef } from 'react'

export default function Locked({ onUnlock, failed }: { onUnlock: () => void; failed: boolean }) {
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    onUnlock()
  }, [onUnlock])

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-8 bg-canvas text-fg text-center overflow-hidden">
      <div className="ambient !h-[60vh]" aria-hidden />
      <div className="relative flex flex-col items-center animate-enter">
        <div className="relative grid place-items-center w-28 h-28">
          {!failed && (
            <>
              <span className="scan-ring absolute inset-0 rounded-full border border-accent/50" aria-hidden />
              <span className="scan-ring absolute inset-0 rounded-full border border-accent/40" style={{ animationDelay: '1.2s' }} aria-hidden />
            </>
          )}
          <span
            className={`relative grid place-items-center w-24 h-24 rounded-full border ${failed ? 'border-bad/40 text-bad' : 'border-accent/30 text-accent'}`}
            style={{
              background: 'radial-gradient(circle at 50% 35%, rgb(var(--surface-3)), rgb(var(--surface-1)))',
              boxShadow: failed ? '0 0 30px -6px rgb(var(--bad) / 0.4)' : '0 0 36px -6px rgb(var(--accent) / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.08)',
            }}
          >
            <FingerprintPattern size={44} strokeWidth={1.75} />
          </span>
        </div>
        <h1 className="mt-8 text-[30px] font-bold tracking-tight">Treino</h1>
        <p className={`mt-1 mb-8 ${failed ? 'text-bad' : 'text-fg-muted'}`}>
          {failed ? 'A verificação não foi concluída.' : 'Confirme sua identidade para continuar.'}
        </p>
        <button onClick={onUnlock} className="btn btn-primary h-14 px-7 text-base">
          <FingerprintPattern size={20} strokeWidth={2.25} />
          Desbloquear com a digital
        </button>
      </div>
    </main>
  )
}
