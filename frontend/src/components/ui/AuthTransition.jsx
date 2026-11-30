import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Logo from './Logo'

/**
 * Full-screen dark loader for signing in, verifying the code and creating an account:
 * the white RDG logo, one thin progress bar, the title and a short status line.
 * `step` / `steps` only decide where the bar sits (login = 3 stages: password, email code, signed in),
 * so it keeps moving forward across pages; it creeps within the current stage while the server works.
 * `done` fills the bar and turns it green for the "Welcome back" moment before redirecting.
 */
export default function AuthTransition({ open, title, subtitle, done = false, steps = 3, step = 0 }) {
  const count = Array.isArray(steps) ? steps.length : steps
  const share = 100 / count
  const floor = step * share + 4
  const cap = (step + 1) * share - 4
  const [pct, setPct] = useState(floor)

  useEffect(() => {
    if (!open) return undefined
    if (done) { setPct(100); return undefined }
    setPct((p) => Math.max(p, floor))
    const id = setInterval(() => setPct((p) => p + (cap - p) * 0.08), 120)
    return () => clearInterval(id)
  }, [open, done, floor, cap])

  if (!open) return null

  return createPortal(
    <div role="status" aria-live="polite" className="fixed inset-0 z-[95] flex animate-rdg-fade-up flex-col items-center justify-center bg-[#0b0b0c] px-6 text-center text-white">
      <Logo onDark className="h-24 sm:h-28" />

      <div className="mt-10 h-[3px] w-56 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out ${done ? 'bg-green-500' : 'bg-white'}`} style={{ width: `${pct}%` }} />
      </div>

      <p className="mt-8 text-sm font-semibold uppercase tracking-[0.3em] text-white">{title}</p>
      {subtitle && <p className="mt-2 max-w-xs text-sm text-slate-500">{subtitle}</p>}
    </div>,
    document.body,
  )
}
