import { Dumbbell, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { localDay } from '../domain/dates'
import { ApiError, login } from '../data/api'
import { markUnlocked, saveToken } from '../native/auth'

export default function Login({ onDone }: { onDone: (token: string) => void }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!senha) return
    setBusy(true)
    setErro(null)
    try {
      const token = await login(senha)
      await saveToken(token)
      await markUnlocked(localDay(new Date().toISOString()))
      onDone(token)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setErro('Senha incorreta.')
      else if (err instanceof ApiError && err.status === 429) setErro('Muitas tentativas. Aguarde alguns minutos.')
      else setErro('Não foi possível conectar. Verifique sua conexão.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="relative min-h-screen flex flex-col justify-center px-6 bg-canvas text-fg overflow-hidden">
      <div className="ambient !h-[60vh]" aria-hidden />
      <div className="relative mx-auto w-full max-w-sm animate-enter">
        <span
          className="grid place-items-center w-16 h-16 rounded-[20px] text-accent-ink"
          style={{
            background: 'radial-gradient(circle at 30% 25%, rgb(var(--accent-hi)), rgb(var(--accent)) 65%)',
            boxShadow: '0 16px 40px -12px rgb(var(--accent) / 0.7), inset 0 1px 0 rgb(255 255 255 / 0.4)',
          }}
          aria-hidden
        >
          <Dumbbell size={30} strokeWidth={2.25} />
        </span>
        <h1 className="mt-6 text-[34px] font-bold tracking-tight">Treino</h1>
        <p className="mt-1 mb-8 text-fg-muted">Acesso restrito. Informe a senha para continuar.</p>
        <form onSubmit={submit} className="space-y-3">
          <div className="relative">
            <LockKeyhole size={18} strokeWidth={2.25} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-faint pointer-events-none" />
            <input
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Senha"
              aria-label="Senha"
              className="field h-14 pl-11 pr-14 text-base"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="icon-btn absolute right-1 top-1/2 -translate-y-1/2"
              aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {show ? <EyeOff size={18} strokeWidth={2.25} /> : <Eye size={18} strokeWidth={2.25} />}
            </button>
          </div>
          {erro && (
            <p role="alert" className="rounded-xl bg-bad/10 border border-bad/25 px-3 py-2 text-sm text-bad">
              {erro}
            </p>
          )}
          <button disabled={busy} className="btn btn-primary w-full h-14 text-base">
            {busy && <span className="w-4 h-4 rounded-full border-2 border-accent-ink/30 border-t-accent-ink animate-spin" aria-hidden />}
            Entrar
          </button>
        </form>
      </div>
    </main>
  )
}
