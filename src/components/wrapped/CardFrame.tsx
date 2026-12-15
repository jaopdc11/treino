import { forwardRef, type ReactNode } from 'react'

/**
 * A 9:16 story card. Sizes inside use container-width units (cqw) so the on-screen card and the
 * 1080 × 1920 export keep the same proportions.
 */
const CardFrame = forwardRef<HTMLDivElement, { eyebrow: string; footer: string; children: ReactNode }>(function CardFrame(
  { eyebrow, footer, children },
  ref,
) {
  return (
    <div
      ref={ref}
      className="wrapped-card relative flex h-full w-full flex-col overflow-hidden text-fg"
      style={{
        containerType: 'inline-size',
        borderRadius: '6cqw',
        padding: '8cqw 7cqw 6cqw',
        background: [
          'radial-gradient(110% 70% at 0% 0%, rgb(var(--accent) / 0.32) 0%, transparent 60%)',
          'radial-gradient(90% 60% at 100% 100%, rgb(var(--accent-soft) / 0.9) 0%, transparent 70%)',
          'linear-gradient(180deg, rgb(var(--surface-2)) 0%, rgb(var(--canvas)) 100%)',
        ].join(','),
        border: '1px solid rgb(var(--accent) / 0.2)',
      }}
    >
      <div className="font-semibold uppercase text-fg-muted" style={{ fontSize: '3.2cqw', letterSpacing: '0.16em' }}>
        {eyebrow}
      </div>
      <div className="wrapped-body flex min-h-0 flex-1 flex-col justify-center">{children}</div>
      <div className="flex items-center justify-between text-fg-faint" style={{ fontSize: '3cqw' }}>
        <span className="font-display font-bold uppercase tracking-[0.2em] text-accent">Treino</span>
        <span>{footer}</span>
      </div>
    </div>
  )
})

export default CardFrame
