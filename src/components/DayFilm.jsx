import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../i18n/LanguageContext'
import SplitTitle from './SplitTitle'
import { SHOTS, STILLS, place } from '../film/shots'
import { LENGTH, SCENES, clamp, clockText, cutAt, dayAt, textAt } from '../film/timeline'
import './DayFilm.css'

// Une journée sur un toit équipé par SupraMax : défiler fait passer les heures,
// de l'aube à la nuit. L'image est une vraie photo, rééclairée en direct par
// src/film/scene.js. Avec « mouvement réduit », en mode économie de données ou
// sans accélération graphique, la page montre l'aube et les mêmes textes, fixes.
const wantsStill = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext || !!navigator.connection?.saveData

// Doit rester identique au préchargement de public/theme-init.js
const pickShot = () => (window.innerWidth < window.innerHeight ? 'tall' : 'wide')

const REST = 6000 // les nuages et les étoiles s'arrêtent 6 s après le dernier défilement

export default function DayFilm() {
  const { t, lang } = useLanguage()
  const [still, setStill] = useState(wantsStill)
  const [shot, setShot] = useState(pickShot)
  const [active, setActive] = useState(0)
  const root = useRef(null)
  const stage = useRef(null)
  const media = useRef(null)
  const photo = useRef(null)
  const day = useRef(null)
  const refresh = useRef(null)

  // Dit à l'en-tête (Header.css) ce qu'il a derrière lui : le film (« on »), le film
  // qui s'en va avec ses textes (« leaving »), ou le reste de la page (rien).
  useLayoutEffect(() => {
    const html = document.documentElement
    const update = () => {
      const { bottom } = root.current.getBoundingClientRect()
      const state = bottom < 60 ? null : still || bottom < window.innerHeight - 4 ? 'leaving' : 'on'
      if (state === html.getAttribute('data-film')) return
      state ? html.setAttribute('data-film', state) : html.removeAttribute('data-film')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => { window.removeEventListener('scroll', update); html.removeAttribute('data-film') }
  }, [still])

  // La photo d'attente est cadrée exactement comme la première image du film
  useLayoutEffect(() => {
    const fit = () => {
      const { clientWidth: W, clientHeight: H } = media.current, r = STILLS[shot]
      const { k, left, top } = place(SHOTS[shot], W, H, SHOTS[shot].horizon[0])
      Object.assign(photo.current.style, { width: `${r.w * k}px`, height: `${r.h * k}px`, transform: `translate(${left + r.x * k}px, ${top + r.y * k}px)` })
    }
    let width = window.innerWidth
    const turn = () => {
      // La hauteur seule change quand le clavier du téléphone s'ouvre : on garde alors le même cadrage.
      if (window.innerWidth === width) return
      width = window.innerWidth
      setShot(pickShot())
    }
    const ro = new ResizeObserver(fit)
    ro.observe(media.current)
    window.addEventListener('resize', turn)
    return () => { ro.disconnect(); window.removeEventListener('resize', turn) }
  }, [shot])

  useEffect(() => {
    if (still) return
    const box = media.current, frame = SHOTS[shot]
    const texts = [...root.current.querySelectorAll('[data-scene]')]
    const clock = day.current.querySelector('.film__clock')
    let film = null, canvas = null, gone = false, seen = true
    let raf = 0, last = 0, started = 0, awake = 0
    let quality = 1, sum = 0, count = 0, before = 0, good = 0, retried = false, settled = false
    let s = -1, goal = 0, ambient = 0, boxes = []

    const measure = () => { goal = clamp(-root.current.getBoundingClientRect().top / stage.current.offsetHeight, 0, LENGTH) }

    const size = () => {
      if (!canvas) return
      const W = box.clientWidth, H = box.clientHeight
      const k = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2.4e6 / (W * H))) * quality
      canvas.width = Math.round(W * k)
      canvas.height = Math.round(H * k)
    }

    // Place de chaque texte à l'écran, pour assombrir le ciel juste derrière lui
    const findTexts = () => {
      boxes = texts.map((el) => {
        const all = el.getBoundingClientRect(), range = document.createRange()
        range.selectNodeContents(el.querySelector('.film__text'))
        const r = range.getBoundingClientRect(), W = box.clientWidth, H = box.clientHeight
        const x = (r.left + r.right) / 2 / W, bottom = (r.bottom - all.top) / H
        const mirrored = document.documentElement.dir === 'rtl'
        return [mirrored ? 1 - x : x, bottom / 2, r.width / 2 / W, bottom / 2]
      })
    }

    const paint = () => {
      const { hour, view, dolly } = cutAt(s), i = Math.min(Math.floor(view), 2), h = frame.horizon
      let words = {}
      texts.forEach((el, n) => {
        const { on, shift } = textAt(SCENES[n], s)
        el.style.opacity = on
        el.style.transform = `translate3d(0, ${(shift * 36).toFixed(2)}px, 0)`
        el.toggleAttribute('data-on', on > 0.5)
        if (on) words = { box: boxes[n], tint: SCENES[n].tint, shade: SCENES[n].shade * on }
      })
      film?.draw({ hour, dolly, horizon: h[i] + (h[i + 1] - h[i]) * (view - i), clock: ambient, ...words })
      day.current.style.setProperty('--day', dayAt(s).toFixed(4))
      const time = clockText(hour)
      if (clock.textContent !== time) clock.textContent = time
      setActive(SCENES.reduce((best, { stop }, n) => (Math.abs(stop - s) < Math.abs(SCENES[best].stop - s) ? n : best), 0))
    }

    // Machine lente : on réduit la définition plutôt que la fluidité. Si cela ne change
    // rien (économie de batterie, écran à 30 images/s), on revient à la belle image.
    const setQuality = (q) => { quality = q; size() }
    const pace = (dt) => {
      sum += dt
      if (++count < 24) return
      const mean = sum / count
      sum = count = 0
      if (before && mean > before * 0.87) { settled = true; setQuality(quality / 0.75) }
      else if (mean > 24 && quality > 0.5) { before = mean; good = 0; setQuality(quality * 0.75) }
      else {
        before = 0
        good = mean < 18 ? good + 1 : 0
        if (good > 5 && quality < 1 && !retried) { retried = true; good = 0; setQuality(quality / 0.75) }
      }
    }

    const tick = (now) => {
      const dt = now - last
      last = now
      s += (goal - s) * (1 - Math.exp(-Math.min(dt, 64) / 120))
      if (Math.abs(goal - s) < 0.0005) s = goal
      const life = clamp((awake - now) / 1500, 0, 1)
      ambient += (Math.min(dt, 64) / 1000) * life
      if (film && !settled && now - started > 400) pace(dt)
      paint()
      raf = seen && (s !== goal || life > 0) ? requestAnimationFrame(tick) : 0
    }

    const wake = () => {
      measure()
      const now = performance.now()
      awake = now + REST
      if (raf || !seen) return
      last = started = now
      sum = count = 0
      raf = requestAnimationFrame(tick)
    }

    const start = async () => {
      const { createScene } = await import('../film/scene')
      const c = document.createElement('canvas')
      c.className = 'film__canvas'
      c.setAttribute('aria-hidden', 'true')
      const made = await createScene(c, shot)
      if (gone) return made.dispose()
      film = made
      canvas = c
      size()
      paint()
      box.append(c)
      requestAnimationFrame(() => { root.current?.setAttribute('data-live', ''); wake() })
      // Le téléphone a repris la mémoire graphique : la photo d'attente revient, puis le film
      c.addEventListener('webglcontextlost', () => { film = canvas = null; c.remove(); root.current?.removeAttribute('data-live'); if (!gone) setTimeout(begin, 1000) }, { once: true })
    }
    // En cas d'échec, on ne change la mise en page que si le visiteur est encore en haut.
    const begin = () => { if (!gone) start().catch(() => { if (!gone && window.scrollY < 40) setStill(true) }) }

    measure()
    findTexts()
    s = goal
    paint()
    const idle = window.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 300)

    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() })
    io.observe(stage.current)
    refresh.current = () => { size(); findTexts(); wake() }
    const ro = new ResizeObserver(refresh.current)
    for (const el of [box, ...root.current.querySelectorAll('.film__text')]) ro.observe(el)
    window.addEventListener('scroll', wake, { passive: true })

    return () => {
      gone = true
      refresh.current = null
      cancelAnimationFrame(raf)
      window.cancelIdleCallback ? cancelIdleCallback(idle) : clearTimeout(idle)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('scroll', wake)
      canvas?.remove()
      film?.dispose()
      root.current?.removeAttribute('data-live')
      texts.forEach((el) => el.removeAttribute('style'))
    }
  }, [still, shot])

  // Le texte et le sens de lecture ont changé
  useEffect(() => {
    const id = requestAnimationFrame(() => refresh.current?.())
    return () => cancelAnimationFrame(id)
  }, [lang])

  const goTo = (i) => {
    const top = root.current.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: Math.ceil(top + SCENES[i].stop * stage.current.offsetHeight), behavior: 'smooth' })
  }

  // Au clavier, atteindre le bouton d'une autre scène y conduit le film
  const onFocus = (e) => {
    const i = Number(e.target.closest('[data-scene]')?.dataset.scene ?? -1)
    if (!still && i >= 0 && i !== active) goTo(i)
  }

  return (
    <section className={`film ${still ? 'film--still' : ''}`} style={{ '--length': LENGTH }} ref={root} onFocus={onFocus}>
      <div className="film__stage" ref={stage}>
        <div className="film__media" ref={media}>
          <img className="film__photo" ref={photo} src={`/film/${shot}-dawn.webp`} alt={t('film_alt')} fetchPriority="high" />
        </div>
        <div className="film__veil" />

        <div className="film__scene film__scene--dawn" data-scene="0" data-on="">
          <div className="film__in container--wide">
            <div className="film__text" data-stagger>
              <span className="eyebrow">{t('home_eyebrow')}</span>
              <SplitTitle className="film__line" text={t('home_hero_title')} />
              <p className="film__sub">{t('home_hero_subtitle')}</p>
            </div>
            <div className="film__actions">
              <Link to="/contact" className="btn btn--secondary btn--lg">
                {t('home_hero_cta')}
                <span className="material-symbols-outlined arrow" aria-hidden="true">arrow_forward</span>
              </Link>
              <Link to="/services" className="btn btn--ghost btn--lg">
                {t('home_hero_cta2')}
              </Link>
            </div>
          </div>
        </div>

        {SCENES.slice(1).map(({ id }, i) => (
          <div className={`film__scene film__scene--${id}`} data-scene={i + 1} key={id}>
            <div className="film__in container--wide">
              <div className="film__text">
                <h2 className="film__line">{t(`film_${id}_title`)}</h2>
                <p className="film__sub">{t(`film_${id}_text`)}</p>
              </div>
              {id === 'night' && (
                <div className="film__actions">
                  <Link to="/contact" className="btn btn--secondary btn--lg">
                    {t('cta_quote')}
                    <span className="material-symbols-outlined arrow" aria-hidden="true">arrow_forward</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        ))}

        {!still && (
          <nav className="film__day" aria-label={t('film_time')} ref={day}>
            <div className="film__day-in container--wide">
              <span className="film__clock" aria-hidden="true">{clockText(6.1)}</span>
              <div className="film__hours">
                <span className="film__path" aria-hidden="true">
                  <span className="film__past" />
                  <span className="film__run"><span className="film__sun" /></span>
                </span>
                {SCENES.map(({ id }, i) => (
                  <button type="button" key={id} onClick={() => goTo(i)} aria-current={active === i ? 'step' : undefined}>
                    {t(`film_${id}`)}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        )}
      </div>
    </section>
  )
}
