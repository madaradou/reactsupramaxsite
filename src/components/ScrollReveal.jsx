import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Chaque carte est suivie séparément : sur mobile, elle s'anime quand elle
// arrive vraiment à l'écran et non dès que le haut de la grille est visible.
const SELECTOR = '[data-reveal], [data-stagger] > :not([data-stagger])'

export default function ScrollReveal() {
  const { pathname } = useLocation()

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        // Les éléments qui arrivent ensemble se suivent ; un élément seul part tout de suite.
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach(({ target }, i) => {
            target.style.setProperty('--reveal-i', i)
            target.setAttribute('data-revealed', '')
            observer.unobserve(target)
          })
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    )

    const watch = (root) => {
      if (!(root instanceof Element)) return
      const els = root.matches(SELECTOR) ? [root] : []
      els.push(...root.querySelectorAll(SELECTOR))
      els.forEach((el) => {
        if (!el.hasAttribute('data-revealed')) observer.observe(el)
      })
    }

    watch(document.body)

    // Les pages sont chargées à la demande (React.lazy) : on observe aussi
    // les éléments ajoutés après coup.
    const mutations = new MutationObserver((records) => {
      records.forEach((r) => r.addedNodes.forEach(watch))
    })
    mutations.observe(document.body, { childList: true, subtree: true })

    return () => {
      mutations.disconnect()
      observer.disconnect()
    }
  }, [pathname])

  return null
}
