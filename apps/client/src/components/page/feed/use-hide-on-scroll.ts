import { useEffect, useRef, useState } from "react"

/** True while the user is scrolling down, so the tab bar can slide away. */
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false)
  const lastScrollY = useRef(0)

  useEffect(() => {
    let ticking = false

    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        const y = window.scrollY
        const direction = y - lastScrollY.current
        if (Math.abs(direction) > 4) {
          setHidden(direction > 0)
        }
        lastScrollY.current = y
        ticking = false
      })
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return hidden
}
