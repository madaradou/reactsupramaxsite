// Le montage du film : ce que l'on voit selon la distance parcourue, en écrans.
// L'heure est presque arrêtée pendant qu'on lit un texte et file entre deux scènes.

export const LENGTH = 3.05

//   stop  : où mène le bouton de la scène
//   show  : le texte apparaît entre les deux premières valeurs, s'efface entre les deux dernières
//   tint  : couleur du ciel dont on assombrit l'arrière du texte (rouge, vert, bleu)
//   shade : force de cette ombre, de 0 à 1
export const SCENES = [
  { id: 'dawn', stop: 0, show: [-2, -1, 0.16, 0.4], tint: [20, 32, 74], shade: 0.56 },
  { id: 'noon', stop: 0.94, show: [0.56, 0.78, 1.12, 1.34], tint: [6, 52, 116], shade: 0.6 },
  { id: 'evening', stop: 1.9, show: [1.56, 1.78, 2.08, 2.28], tint: [50, 24, 62], shade: 0.68 },
  { id: 'night', stop: 2.95, show: [2.42, 2.66, 9, 10], tint: [4, 14, 32], shade: 0 },
]

// écrans, heure, cadrage (indice de `horizon` dans shots.js), avancée de la caméra
const CUT = [
  [0, 6.1, 0, 0],
  [0.22, 6.3, 0, 0.02],
  [0.8, 12.1, 1, 0.12],
  [1.1, 12.9, 1, 0.17],
  [1.68, 18.3, 2, 0.28],
  [2.04, 18.75, 2, 0.34],
  [2.65, 21.2, 3, 0.46],
  [LENGTH, 21.5, 3, 0.52],
]

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => t * t * (3 - 2 * t)
const ramp = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1))

export function cutAt(s) {
  const i = clamp(CUT.findIndex(([at]) => at >= s), 1, CUT.length - 1)
  const a = CUT[i - 1], b = CUT[i], t = ramp(a[0], b[0], s)
  const [, hour, view, dolly] = a.map((v, n) => v + (b[n] - v) * t)
  return { hour, view, dolly }
}

export const textAt = ({ show: [a, b, c, d] }, s) => ({ on: ramp(a, b, s) * (1 - ramp(c, d, s)), shift: 1 - ramp(a, b, s) - ramp(c, d, s) })

// Position du soleil sur la frise, de 0 (aube) à 1 (nuit)
export function dayAt(s) {
  const i = clamp(SCENES.findIndex(({ stop }) => stop >= s), 1, SCENES.length - 1)
  const a = SCENES[i - 1].stop, b = SCENES[i].stop
  return clamp((i - 1 + (s - a) / (b - a)) / (SCENES.length - 1), 0, 1)
}

export const clockText = (hour) => {
  const m = Math.round(hour * 60)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
