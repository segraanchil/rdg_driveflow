// Tiny global store for loading indicators. The API client reports every request here;
// <GlobalLoader /> listens and shows the top bar (reads) or the saving card (writes).
// Uploads also report how much has been sent (`progress`, 0–100) so the card can show a real percentage.
const state = { reads: 0, writes: 0, message: '', progress: null }
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn({ ...state }))

export function subscribeLoading(fn) {
  listeners.add(fn)
  fn({ ...state })
  return () => listeners.delete(fn)
}

/**
 * Call when a request starts; returns a function to call when it ends.
 * The returned function also has `.progress(percent)` for uploads.
 */
export function trackRequest(kind, message) {
  if (kind === 'write') {
    state.writes += 1
    state.message = message || 'Saving…'
    state.progress = null
  } else {
    state.reads += 1
  }
  emit()
  let done = false
  const finish = () => {
    if (done) return
    done = true
    if (kind === 'write') {
      state.writes = Math.max(0, state.writes - 1)
      if (state.writes === 0) state.progress = null
    } else {
      state.reads = Math.max(0, state.reads - 1)
    }
    emit()
  }
  finish.progress = (percent) => {
    if (done || kind !== 'write') return
    state.progress = Math.max(0, Math.min(100, Math.round(percent)))
    emit()
  }
  return finish
}
