// Joue le film sur un canvas : la dernière image demandée, à la cadence de l'écran.
// Tourne dans un worker (worker.js) ou, à défaut, dans la page (player.js).
import { createScene } from './scene.js'

const nextFrame = (f) => (self.requestAnimationFrame ? self.requestAnimationFrame(f) : setTimeout(f, 16))

export async function createEngine(canvas, name, { wait, onLost }) {
  const scene = await createScene(canvas, name, wait)
  let view = null, drawn = null, asked = 0, running = false, closed = false
  let last = 0, started = 0, sum = 0, count = 0
  let quality = 1, before = 0, good = 0, retried = false, settled = false

  // Machine lente : on réduit la définition plutôt que la fluidité. Si cela ne change
  // rien (économie de batterie, écran à 30 images/s), on revient à la belle image.
  const setQuality = (q) => { quality = q; drawn = null }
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

  const render = () => {
    if (closed) return
    const now = performance.now(), dt = now - last
    last = now
    if (dt > 250) { started = now; sum = count = 0 } // sortie de repos
    else if (!settled && now - started > 400) pace(dt)
    if (view !== drawn) {
      const W = Math.round(view.width * quality), H = Math.round(view.height * quality)
      if (canvas.width !== W) canvas.width = W
      if (canvas.height !== H) canvas.height = H
      scene.draw(view)
      drawn = view
    }
    running = now - asked < 200 // garde la cadence un instant après la dernière demande
    if (running) nextFrame(render)
  }

  canvas.addEventListener('webglcontextlost', () => { if (!closed) { closed = true; onLost() } })

  return {
    show(next) {
      view = next
      asked = performance.now()
      if (!running) { running = true; nextFrame(render) }
    },
    close() { closed = true; scene.dispose() },
  }
}
