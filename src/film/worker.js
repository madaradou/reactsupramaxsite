// Le film dessiné hors de la page. Premier message : { canvas, name, wait } ; ensuite, une image par message.
import { createEngine } from './engine.js'

let engine = null

self.onmessage = async ({ data }) => {
  if (engine) return engine.show(data)
  try {
    engine = await createEngine(data.canvas, data.name, { wait: data.wait, onLost: () => self.postMessage('lost') })
    self.postMessage('ready')
  } catch {
    self.postMessage('failed')
  }
}
