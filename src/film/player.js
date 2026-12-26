// Ouvre le film. Un worker le dessine : ni son démarrage ni ses images ne bloquent la page.
// Les navigateurs sans WebGL dans les workers (Safari avant 17) le dessinent dans la page.

const newCanvas = () => {
  const canvas = document.createElement('canvas')
  canvas.className = 'film__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}

const inWorker = (name, { wait, onLost, signal }) =>
  new Promise((resolve, reject) => {
    const canvas = newCanvas(), surface = canvas.transferControlToOffscreen()
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    const stop = () => worker.terminate()
    signal.addEventListener('abort', stop)
    worker.onmessage = ({ data }) => {
      if (data === 'ready') return resolve({ canvas, show: (view) => worker.postMessage(view) })
      stop()
      data === 'lost' ? onLost() : reject(new Error('No WebGL2 in this worker'))
    }
    worker.onerror = () => { stop(); reject(new Error('Worker failed')) }
    worker.postMessage({ canvas: surface, name, wait }, [surface])
  })

const inPage = async (name, { wait, onLost, signal }) => {
  const { createEngine } = await import('./engine.js')
  const canvas = newCanvas(), engine = await createEngine(canvas, name, { wait, onLost })
  if (signal.aborted) engine.close()
  else signal.addEventListener('abort', engine.close)
  return { canvas, show: engine.show }
}

// Rend { canvas, show(image) } ; échoue si la machine ne peut pas jouer le film.
//   wait   : délai avant de solliciter la carte graphique (les photos se chargent pendant ce temps)
//   onLost : le système a repris la carte graphique, il faut rouvrir le film
//   signal : AbortSignal qui ferme le film
export async function openFilm(name, options) {
  if ('transferControlToOffscreen' in HTMLCanvasElement.prototype) {
    try { return await inWorker(name, options) } catch { /* la page essaie elle-même */ }
  }
  if (options.signal.aborted) throw new Error('Closed')
  return inPage(name, options)
}
