import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../i18n/LanguageContext'
import SplitTitle from './SplitTitle'
import { SHOTS, STILLS, place } from '../film/shots'
import { LENGTH, SCENES, clamp, clockText, cutAt, dayAt, textAt } from '../film/timeline'
import { openFilm } from '../film/player'
import './DayFilm.css'

// Une journée sur un toit équipé par SupraMax : défiler fait passer les heures,
// de l'aube à la nuit. L'image est une vraie photo, rééclairée en direct (dossier
// src/film, scene.js pour la lumière). Avec « mouvement réduit », en mode économie de données ou
// sans accélération graphique, la page montre l'aube et les mêmes textes, fixes.
const wantsStill = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext || !!navigator.connection?.saveData

// Doit rester identique au préchargement de public/theme-init.js
const pickShot = () => (window.innerWidth < window.innerHeight ? 'tall' : 'wide')

const REST = 6000 // les nuages et les étoiles s'arrêtent 6 s après le dernier défilement
const ENTRANCE = 1200 // le titre se pose d'abord ; le film démarre ensuite, sans gêner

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
    const show = (state) => {
      if (state === html.getAttribute('data-film')) return
      state ? html.setAttribute('data-film', state) : html.removeAttribute('data-film')
    }
    const update = () => {
      const { bottom } = root.current.getBoundingClientRect()
      show(bottom < 60 ? null : still || bottom < window.innerHeight - 4 ? 'leaving' : 'on')
    }
    show(still ? 'leaving' : 'on') // la page s'ouvre en haut ; mesurée ensuite, pour ne pas retarder l'affichage
    const id = requestAnimationFrame(update)
    window.addEventListener('scroll', update, { passive: true })
    return () => { cancelAnimationFrame(id); window.removeEventListener('scroll', update); html.removeAttribute('data-film') }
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
    // Copiés ici : une dernière image peut encore passer après le départ de la page
    const section = root.current, screen = stage.current, box = media.current, bar = day.current
    const frame = SHOTS[shot], born = performance.now()
    const texts = [...section.querySelectorAll('[data-scene]')]
    const clock = bar.querySelector('.film__clock')
    const closing = new AbortController()
    let film = null, opened = false, seen = true
    let raf = 0, last = 0, awake = 0
    let s = -1, goal = 0, ambient = 0, size = {}, boxes = []

    // Définition de l'image, et place de chaque texte pour assombrir le ciel juste derrière lui
    const survey = () => {
      const W = box.clientWidth, H = box.clientHeight, mirrored = document.documentElement.dir === 'rtl'
      const k = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2.4e6 / (W * H)))
      size = { width: Math.round(W * k), height: Math.round(H * k) }
      boxes = texts.map((el) => {
        const range = document.createRange()
        range.selectNodeContents(el.querySelector('.film__text'))
        const r = range.getBoundingClientRect(), x = (r.left + r.right) / 2 / W
        const bottom = (r.bottom - el.getBoundingClientRect().top) / H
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
      film?.show({ ...size, hour, dolly, horizon: h[i] + (h[i + 1] - h[i]) * (view - i), clock: ambient, ...words })
      bar.style.setProperty('--day', dayAt(s).toFixed(4))
      const time = clockText(hour)
      if (clock.textContent !== time) clock.textContent = time
      setActive(SCENES.reduce((best, { stop }, n) => (Math.abs(stop - s) < Math.abs(SCENES[best].stop - s) ? n : best), 0))
    }

    const tick = (now) => {
      const dt = Math.min(now - last, 64)
      last = now
      s += (goal - s) * (1 - Math.exp(-dt / 120))
      if (Math.abs(goal - s) < 0.0005) s = goal
      const life = clamp((awake - now) / 1500, 0, 1)
      ambient += (dt / 1000) * life
      paint()
      raf = seen && (s !== goal || life > 0) ? requestAnimationFrame(tick) : 0
    }

    const wake = () => {
      goal = clamp(-section.getBoundingClientRect().top / screen.offsetHeight, 0, LENGTH)
      if (s < 0) s = goal
      const now = performance.now()
      awake = now + REST
      if (raf || !seen) return
      last = now
      raf = requestAnimationFrame(tick)
    }

    const open = async () => {
      if (opened) return
      opened = true
      try {
        film = await openFilm(shot, { wait: Math.max(0, ENTRANCE - performance.now() + born), onLost, signal: closing.signal })
        if (closing.signal.aborted) return
        box.append(film.canvas)
        wake()
        // Deux images plus tard, le film est dessiné : il apparaît en fondu sur la photo d'attente
        requestAnimationFrame(() => requestAnimationFrame(() => { if (film) section.setAttribute('data-live', '') }))
      } catch {
        // On ne change la mise en page que si le visiteur est encore en haut
        if (!closing.signal.aborted && window.scrollY < 40) setStill(true)
      }
    }
    // Le téléphone a repris la mémoire graphique : la photo d'attente revient, puis le film
    const onLost = () => {
      film?.canvas.remove()
      film = null
      section.removeAttribute('data-live')
      setTimeout(() => { if (!closing.signal.aborted) { opened = false; open() } }, 1000)
    }

    // Le film se charge une fois la page affichée, ou dès le premier défilement
    if (document.readyState === 'complete') open()
    else window.addEventListener('load', open, { once: true, signal: closing.signal })
    const onScroll = () => { open(); wake() }
    window.addEventListener('scroll', onScroll, { passive: true, signal: closing.signal })
    document.addEventListener('visibilitychange', wake, { signal: closing.signal })

    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() })
    io.observe(screen)
    refresh.current = () => { survey(); wake() }
    const ro = new ResizeObserver(refresh.current)
    for (const el of [box, ...section.querySelectorAll('.film__text')]) ro.observe(el)

    return () => {
      closing.abort()
      refresh.current = null
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      film?.canvas.remove()
      section.removeAttribute('data-live')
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
