import { ChevronLeft } from 'lucide-react'

export default function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="btn btn-ghost -ml-2 mb-2 pl-1 pr-3 text-sm text-accent">
      <ChevronLeft size={20} strokeWidth={2.25} />
      Voltar
    </button>
  )
}
