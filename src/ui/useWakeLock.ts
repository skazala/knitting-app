import { useEffect } from 'react'

/** Не дає екрану згаснути, поки відкрито схему. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let active = true
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const l = await navigator.wakeLock?.request('screen')
        if (active) lock = l
        else void l?.release()
      } catch {
        // Енергоощадний режим може заборонити; на роботу додатка це не впливає.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}
