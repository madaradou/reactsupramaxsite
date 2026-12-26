// Les deux prises de vue du film. Coordonnées en pixels de la photo d'origine.
//   x0, y0, w, h : partie de la photo enregistrée dans /film/<nom>.webp
//   far          : fin de la toiture (au-delà, la ville ne bouge pas quand la caméra avance)
//   bottom       : dernière ligne utilisable en bas
//   sky          : hauteur du dégradé du ciel au-dessus de `far`
//   rise, set    : où le soleil se lève et se couche
//   horizon      : hauteur de `far` à l'écran à l'aube, à midi, le soir et la nuit
export const SHOTS = {
  wide: { name: 'wide', x0: 0, y0: 500, w: 2000, h: 740, far: 735, bottom: 1240, sky: 810, focus: 1000, vanish: 1010, rise: [1572, 672], set: [716, 676], horizon: [0.72, 0.67, 0.69, 0.71] },
  tall: { name: 'tall', x0: 200, y0: 890, w: 1300, h: 1010, far: 1000, bottom: 1900, sky: 1100, focus: 880, vanish: 700, rise: [1190, 985], set: [716, 985], horizon: [0.66, 0.58, 0.62, 0.64] },
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Place la photo dans un écran de W x H, la fin du toit étant à la hauteur
// `horizon` (0 = haut, 1 = bas). Rend l'échelle et la position du pixel (0, 0).
export function place(shot, W, H, horizon) {
  const k = Math.max(W / shot.w, (H * 0.5) / (shot.bottom - shot.far))
  const left = clamp(W / 2 - shot.focus * k, W - (shot.x0 + shot.w) * k, -shot.x0 * k)
  return { k, left, top: H * horizon - shot.far * k }
}

// Partie de la photo couverte par les images d'attente /film/<nom>-dawn.webp
export const STILLS = {
  wide: { x: 0, y: -265, w: 2000, h: 1505 },
  tall: { x: 200, y: -400, w: 1300, h: 2300 },
}
