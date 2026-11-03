import { create } from 'zustand'

const SEEN_KEY = 'seo-sentry:tour-seen'

/** Reading storage can throw in private windows; then the tour is not forced on the user. */
const readSeen = (): boolean => {
  try {
    return window.localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return true
  }
}

interface TourState {
  open: boolean
  start: () => void
  close: () => void
}

/**
 * The product tour. It runs on the dashboard, but any screen can start it.
 * It opens by itself the first time, until the user finishes or skips it.
 */
export const useTourStore = create<TourState>(set => ({
  open: !readSeen(),
  start: () => set({ open: true }),
  close: () => {
    try {
      window.localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Storage blocked: the tour can open again next time, which is harmless.
    }
    set({ open: false })
  }
}))
