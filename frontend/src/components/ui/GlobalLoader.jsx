import { useEffect, useRef, useState } from 'react'
import { CarFront } from 'lucide-react'
import { subscribeLoading } from '../../lib/loading'

/**
 * App-wide loading indicators, driven by every API request (see api/client.js) and page changes:
 *  - any request or page load: a bar across the top of the screen that creeps forward, then completes
 *  - saving / uploading / deleting: a card shown after 250 ms (so instant actions don't flash) that blocks
 *    double clicks. Uploads show the real percentage sent; once sent, it says the server is processing.
 *    After 8 seconds it reassures the person instead of looking stuck.
 */
export default function GlobalLoader() {
  const [s, setS] = useState({ reads: 0, writes: 0, message: '', progress: null })
  const [showCard, setShowCard] = useState(false)
  const [slow, setSlow] = useState(false)
  const [bar, setBar] = useState(0)
  const timer = useRef(null)

  useEffect(() => subscribeLoading(setS), [])

  const busy = s.reads + s.writes > 0

  // Top bar creeps toward 90% while busy, then completes and fades.
  useEffect(() => {
    if (busy) {
      setBar((b) => (b === 0 || b === 100 ? 12 : b))
      const id = setInterval(() => setBar((b) => b + (90 - b) * 0.12), 200)
      return () => clearInterval(id)
    }
    setBar((b) => (b > 0 ? 100 : 0))
    const id = setTimeout(() => setBar(0), 400)
    return () => clearTimeout(id)
  }, [busy])

  useEffect(() => {
    clearTimeout(timer.current)
    if (s.writes > 0) {
      timer.current = setTimeout(() => setShowCard(true), 250)
      const slowId = setTimeout(() => setSlow(true), 8000)
      return () => { clearTimeout(timer.current); clearTimeout(slowId) }
    }
    setShowCard(false)
    setSlow(false)
    return undefined
  }, [s.writes])

  const uploading = s.progress !== null
  const sent = uploading && s.progress >= 100

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1">
        <div
          className="h-full rounded-r-full bg-gradient-to-r from-slate-500 via-slate-900 to-slate-900 shadow-[0_0_10px_rgba(0,0,0,.35)] transition-[width,opacity] duration-300 ease-out"
          style={{ width: `${bar}%`, opacity: bar > 0 && bar < 100 ? 1 : 0 }}
        />
      </div>
      {showCard && (
        <div role="status" aria-live="polite" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
          <div className="w-72 animate-rdg-fade-up rounded-2xl bg-white p-6 text-center shadow-lift">
            {uploading && !sent ? (
              <p className="font-display text-4xl font-bold tabular-nums text-slate-900">{s.progress}<span className="text-2xl text-slate-400">%</span></p>
            ) : (
              <div className="relative mx-auto mb-1 h-12 w-12">
                <span className="absolute inset-0 rounded-full border-4 border-slate-100" />
                <span className="absolute inset-0 animate-rdg-spin rounded-full border-4 border-transparent border-r-slate-900 border-t-slate-900" />
              </div>
            )}
            <p className="mt-2 font-bold text-slate-900">{sent ? 'Processing…' : s.message || 'Saving…'}</p>

            {uploading ? (
              <div className="mx-auto mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.progress}>
                <div className={`h-full rounded-full bg-slate-900 transition-[width] duration-200 ${sent ? 'animate-pulse' : ''}`} style={{ width: `${s.progress}%` }} />
              </div>
            ) : (
              <div className="relative mx-auto mt-3 h-6 w-40 overflow-hidden">
                <span className="absolute bottom-1 left-0 right-0 border-b-2 border-dashed border-slate-200" />
                <CarFront size={18} className="absolute bottom-1.5 animate-rdg-drive text-slate-900" />
              </div>
            )}

            <p className="mt-3 text-xs text-slate-400">
              {slow ? 'Still working: this is taking longer than usual, maybe a slow connection. Please keep this page open.' : sent ? 'Upload complete. Finishing up…' : 'Please don’t close this page.'}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
