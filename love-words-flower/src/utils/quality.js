// Phone / desktop trade-offs in one place.
// URL: ?quality=low or ?quality=high forces a profile and locks the resolution (use high when recording).
const forced = new URLSearchParams(window.location.search).get('quality')
const touch = window.matchMedia?.('(pointer: coarse)').matches
const small = Math.min(window.innerWidth, window.innerHeight) < 700

export const MOBILE = forced ? forced === 'low' : touch || small

export const QUALITY = {
  ...(MOBILE
    ? { maxDpr: 1.75, minDpr: 1, density: 0.8, atlasScale: 0.625, msaa: 2, mirrorRes: 512, mirrorBlur: [80, 20], dust: 350 }
    : { maxDpr: 2, minDpr: 1, density: 1, atlasScale: 1, msaa: 4, mirrorRes: 1024, mirrorBlur: [160, 40], dust: 700 }),
  // lower the resolution automatically when the frame rate drops (off when a profile is forced)
  adaptive: !forced,
}
