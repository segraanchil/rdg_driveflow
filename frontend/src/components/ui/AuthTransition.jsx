import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Logo from './Logo'

/** The three stages of logging in, shown as a tracker under the progress bar. */
export const LOGIN_STEPS = ['Password', 'Email code', 'Signed in']

/**
 * Full-screen branded loader for signing in, verifying the code and creating an account:
 * the RDG logo, a road line with a car driving across, a short status message, a progress bar
 * and a step tracker (`steps`, with `step` = the index being worked on).
 * The bar creeps forward inside the current step's share while the server works, and fills when `done`.
 * `done` swaps the car for a check mark for the "Welcome back" moment before redirecting.
 */
export default function AuthTransition({ open, title, subtitle, done = false, steps = LOGIN_STEPS, step = 0 }) {
  const share = 100 / steps.length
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
  const current = done ? steps.length - 1 : step

  return createPortal(
    <div role="status" aria-live="polite" className="fixed inset-0 z-[95] flex animate-rdg-fade-up flex-col items-center justify-center bg-slate-900 px-6 text-center text-white">
      <Logo onDark className="h-24 sm:h-32" />
      {/* Taller than the check (and not clipped when done) so its ring and pop animation are never cut off. */}
      <div className={`relative mt-6 flex h-16 w-64 items-center justify-center ${done ? '' : 'overflow-hidden'}`} aria-hidden>
        {done ? (
          // The finished state replaces the road: one check mark, centred in the same box by flexbox
          // (no translate tricks, which the pop animation's transform would override).
          <span className="flex h-12 w-12 animate-rdg-pop items-center justify-center rounded-full bg-green-500 text-slate-900 shadow-[0_0_0_6px_rgba(34,197,94,.18)]">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="24" className="animate-rdg-draw" />
            </svg>
          </span>
        ) : (
          <>
          <span className="absolute bottom-2 left-0 right-0 border-b-2 border-dashed border-white/25" />
          <svg viewBox="0 0 48 20" className="absolute bottom-2.5 h-6 w-14 animate-rdg-road fill-white">
            <path d="M6 13c0-1.2.6-2.2 1.6-2.7L14 7c2-1.5 4.6-2.4 7.4-2.4h7c2.6 0 5 1 6.8 2.8l2.6 2.6 3.3.6c1.6.3 2.9 1.7 2.9 3.4V15H40.6a3.6 3.6 0 0 0-7.2 0H15.6a3.6 3.6 0 0 0-7.2 0H6v-2zm19-6.4v3.6h9.4l-1.6-1.6a6.4 6.4 0 0 0-4.5-2h-3.3zm-2 0h-1.6c-2 0-3.9.6-5.5 1.7l-2.7 1.9H23V6.6z" />
            <circle cx="12" cy="15.4" r="2.6" /><circle cx="37" cy="15.4" r="2.6" />
          </svg>
          </>
        )}
      </div>
      <p className="mt-5 font-display text-2xl font-bold uppercase italic tracking-wide">{title}</p>
      {subtitle && <p className="mt-1 max-w-xs text-sm text-slate-400">{subtitle}</p>}

      {/* Progress: a bar with the percentage, then the steps (done ones ticked, the current one lit) */}
      <div className="mt-7 w-full max-w-xs">
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
            <div className={`h-full rounded-full transition-[width] duration-300 ease-out ${done ? 'bg-green-500' : 'bg-white'}`} style={{ width: `${pct}%` }} />
          </div>
          <span className="w-9 text-right text-xs font-bold tabular-nums text-slate-300">{Math.round(pct)}%</span>
        </div>
        <ol className="mt-4 flex justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide">
          {steps.map((label, i) => {
            const complete = i < current || done
            const active = i === current && !done
            return (
              <li key={label} className={`flex items-center gap-1.5 ${complete ? 'text-green-400' : active ? 'text-white' : 'text-slate-500'}`}>
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] ${complete ? 'bg-green-500 text-slate-900' : active ? 'bg-white text-slate-900' : 'border border-slate-600'}`}>
                  {complete ? (
                    <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  ) : active ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-900" /> : i + 1}
                </span>
                {label}
              </li>
            )
          })}
        </ol>
      </div>
    </div>,
    document.body,
  )
}
