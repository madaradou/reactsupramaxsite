// La lumière à chaque heure. Entre deux lignes, tout est mélangé en douceur.
//        heure  zénith     milieu     horizon    soleil     ombres             lumières           désat. étoiles reflets nuages
const T = [
  [5.6, '#0a1c3e', '#39406e', '#b8646a', '#ff8a5c', [0.10, 0.12, 0.24], [0.30, 0.22, 0.30], 0.45, 0.35, 0.8, '#7a5a7c'],
  [6.1, '#12335c', '#6d7099', '#ffae72', '#ffc489', [0.13, 0.15, 0.26], [0.38, 0.29, 0.31], 0.30, 0.10, 1.0, '#ffb598'],
  [8.0, '#1c5a9f', '#6ba0cf', '#f6dcb4', '#ffe9c8', [0.62, 0.66, 0.80], [0.98, 0.86, 0.72], 0.08, 0.00, 0.8, '#fff1df'],
  [12.5, '#0b4488', '#2a78c4', '#a9d2ef', '#ffffff', [0.96, 0.98, 1.06], [1.08, 1.06, 1.03], 0.00, 0.00, 0.6, '#ffffff'],
  [16.5, '#1b4f8b', '#5f93c0', '#f3d6a6', '#fff0cf', [0.74, 0.72, 0.80], [1.12, 0.96, 0.76], 0.00, 0.00, 0.8, '#fff0d6'],
  [18.5, '#1b3667', '#8f5f82', '#ff9f4a', '#ffbe68', [0.17, 0.15, 0.24], [0.56, 0.36, 0.27], 0.12, 0.00, 1.1, '#ff9f70'],
  [19.3, '#0c2049', '#363f74', '#ec8a5c', '#ff8a4d', [0.085, 0.095, 0.19], [0.28, 0.21, 0.26], 0.35, 0.18, 0.9, '#a8606f'],
  [20.4, '#050f28', '#122a56', '#3e4a7e', '#ff7a45', [0.045, 0.06, 0.13], [0.11, 0.13, 0.23], 0.60, 0.75, 0.7, '#2f3a66'],
  [21.5, '#020816', '#081a39', '#1d3a68', '#ff7a45', [0.030, 0.045, 0.105], [0.070, 0.095, 0.180], 0.72, 1.00, 0.6, '#1c2c52'],
]
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const rgb = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255))
const KEYS = T.map(([hour, zenith, mid, low, sun, shade, lit, desat, stars, shine, cloud]) => ({
  hour, zenith: rgb(zenith), mid: rgb(mid), low: rgb(low), sun: rgb(sun), cloud: rgb(cloud), shade, lit, desat, stars, shine,
}))
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t)

export function lightAt(hour) {
  let i = KEYS.findIndex((k) => k.hour >= hour)
  if (i === 0) return KEYS[0]
  if (i < 0) return KEYS[KEYS.length - 1]
  const a = KEYS[i - 1], b = KEYS[i], x = (hour - a.hour) / (b.hour - a.hour), t = x * x * (3 - 2 * x)
  return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], t)]))
}
