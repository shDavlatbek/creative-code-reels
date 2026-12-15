import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import { MOBILE, QUALITY } from './utils/quality'
import Experience from './components/Experience'

const DPR_MAX = Math.min(window.devicePixelRatio || 1, QUALITY.maxDpr)
const DPR_MIN = Math.min(DPR_MAX, QUALITY.minDpr)

// No titles, captions, counts or controls on screen: the sentences are the only text.
// (Press R to replay the growth.)
export default function App() {
  const [data, setData] = useState(null)
  const [playId, setPlayId] = useState(0)
  const [dpr, setDpr] = useState(DPR_MAX)

  useEffect(() => {
    loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks, { scale: QUALITY.atlasScale })
      const t0 = performance.now()
      const flower = buildFlower(atlas.entries, { density: QUALITY.density })
      console.info(
        `[flower] ${flower.count} sentences · ${flower.languages} languages · ${(performance.now() - t0) | 0} ms · ${MOBILE ? 'phone' : 'desktop'} profile`
      )
      setData({ atlas, flower })
    })
    const onKey = (e) => (e.key === 'r' || e.key === 'R') && setPlayId((n) => n + 1)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}
    >
      {QUALITY.adaptive && (
        // steps the resolution down while the frame rate is low, and back up when it recovers
        <PerformanceMonitor
          factor={1}
          flipflops={4}
          onChange={({ factor }) => setDpr(Math.round((DPR_MIN + (DPR_MAX - DPR_MIN) * factor) * 4) / 4)}
          onFallback={() => setDpr(DPR_MIN)}
        />
      )}
      {data && <Experience key={playId} atlas={data.atlas} flower={data.flower} playId={playId} />}
    </Canvas>
  )
}
