import { useEffect, useRef } from 'react'

const DURATION = 1400

// Compte de 0 jusqu'au nombre au moment où son bloc apparaît (ScrollReveal).
// Le HTML contient toujours la vraie valeur : sans animation, rien ne change.
// Les valeurs comme "24/7" ou "3" restent fixes.
export default function CountUp({ value, className }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    const [, digits, suffix] = value.match(/^(\d{2,})(\D*)$/) || []
    const block = el.closest('[data-reveal], [data-stagger] > *')
    if (!digits || !block) return

    let raf
    const start = (event) => {
      if (event.target !== block) return
      block.removeEventListener('animationstart', start)
      // Largeur figée pendant le compte, pour que les voisins ne bougent pas.
      el.style.minWidth = `${el.offsetWidth}px`
      let from
      const tick = (now) => {
        from ??= now
        const p = Math.min((now - from) / DURATION, 1)
        el.textContent = Math.round(digits * (1 - (1 - p) ** 4)) + suffix
        if (p < 1) raf = requestAnimationFrame(tick)
        else el.style.minWidth = ''
      }
      raf = requestAnimationFrame(tick)
    }
    block.addEventListener('animationstart', start)

    return () => {
      block.removeEventListener('animationstart', start)
      cancelAnimationFrame(raf)
      el.textContent = value
      el.style.minWidth = ''
    }
  }, [value])

  return <span ref={ref} className={className}>{value}</span>
}
