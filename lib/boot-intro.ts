// Tracks the pickup intro that plays as the site's load screen.
// Module state resets on every full page load (refresh), so the intro plays again each time.
let done = false
const listeners = new Set<() => void>()

export const bootIntro = {
  isDone: () => done,
  finish() {
    if (done) return
    done = true
    listeners.forEach((fn) => fn())
    listeners.clear()
  },
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}
