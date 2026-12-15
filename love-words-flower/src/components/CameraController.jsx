import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { STEM, RACEME_H } from '../utils/petalCoordinates'
import { MOBILE } from '../utils/quality'

const DEG = Math.PI / 180
// where the orbit centre may wander when panning / zooming to the cursor: the air around the plant
const BOUNDS = new THREE.Box3(new THREE.Vector3(-1.8, 0.4, -1.8), new THREE.Vector3(1.8, STEM.P3.y + RACEME_H + 0.3, 1.8))
const IDLE_MS = 5000 // the slow auto-orbit resumes after this long without input

/**
 * Scripted cinematography while the flower grows (values tweened by the master timeline),
 * then mouse / touch orbit, zoom and pan with a slow auto-orbit.
 * Any click, touch or scroll takes the camera over at once; the plant keeps growing.
 *  PC:    drag rotate · wheel zooms toward the cursor · right-drag or arrow keys pan
 *  phone: one finger rotate · pinch zoom · two fingers pan
 */
export default function CameraController({ cam, uniforms, free: done }) {
  const { camera, size, gl } = useThree()
  const controls = useRef()
  const target = useRef(new THREE.Vector3(0, 1, 0))
  const curve = useMemo(() => new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const [taken, setTaken] = useState(false)
  const [spin, setSpin] = useState(true)
  const idle = useRef(0)
  const free = done || taken

  const view = useMemo(() => new URLSearchParams(window.location.search).get('view')?.split(',').map(Number), [])

  useFrame((_, dt) => {
    const c = controls.current
    if (free) {
      // while auto-orbiting, drift gently back to the stem so the turn stays centred on the plant
      if (c && spin && !view) {
        const k = Math.min(1, dt * 0.4)
        tmp.set(-c.target.x * k, 0, -c.target.z * k)
        c.target.add(tmp)
        camera.position.add(tmp)
      }
      return
    }
    if (view) Object.assign(cam, { radius: view[0], az: view[1], el: view[2], ty: view[3], follow: 0 })
    // follow the middle of the flower spike as the stem lifts it
    curve.getPoint(uniforms.uGrow.value, tmp)
    tmp.y += 0.2 + RACEME_H * 0.5 * uniforms.uBudScale.value
    const fixed = new THREE.Vector3(0, cam.ty, 0)
    target.current.copy(fixed).lerp(tmp, cam.follow)
    // the plant is tall and slim, so only very narrow screens need to back off
    const aspect = size.width / size.height
    const r = cam.radius / Math.min(1, aspect / 0.5)
    const az = cam.az * DEG, el = cam.el * DEG
    camera.position.set(
      target.current.x + r * Math.cos(el) * Math.sin(az),
      Math.max(0.25, target.current.y + r * Math.sin(el)),
      target.current.z + r * Math.cos(el) * Math.cos(az)
    )
    camera.lookAt(target.current)
  })

  // hand the camera over on the very first touch / click / scroll, before the controls see the event
  useEffect(() => {
    if (free) return
    const el = gl.domElement
    const take = () => {
      const c = controls.current
      if (c) {
        c.target.copy(target.current)
        c.enabled = true
        c.update()
      }
      setTaken(true)
    }
    const opts = { capture: true, passive: true }
    el.addEventListener('pointerdown', take, opts)
    el.addEventListener('wheel', take, opts)
    return () => {
      el.removeEventListener('pointerdown', take, opts)
      el.removeEventListener('wheel', take, opts)
    }
  }, [free, gl])

  useEffect(() => {
    if (free && controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [free])

  // arrow keys pan (up / down travels along the plant)
  useEffect(() => {
    const c = controls.current
    if (!c || MOBILE) return
    c.listenToKeyEvents(window)
    return () => c.stopListenToKeyEvents()
  }, [])

  useEffect(() => () => clearTimeout(idle.current), [])

  const handlers = useMemo(
    () => ({
      onStart: () => {
        clearTimeout(idle.current)
        setSpin(false)
      },
      onEnd: () => {
        clearTimeout(idle.current)
        idle.current = setTimeout(() => setSpin(true), IDLE_MS)
      },
      // keep the orbit centre around the plant; move the camera with it so nothing jumps
      onChange: () => {
        const c = controls.current
        if (!c) return
        const before = tmp.copy(c.target)
        c.target.clamp(BOUNDS.min, BOUNDS.max)
        camera.position.add(before.negate().add(c.target))
      },
    }),
    [camera, tmp]
  )

  return (
    <OrbitControls
      ref={controls}
      enabled={free}
      enableDamping
      dampingFactor={MOBILE ? 0.08 : 0.06}
      rotateSpeed={MOBILE ? 0.75 : 0.9}
      zoomSpeed={MOBILE ? 1 : 0.9}
      panSpeed={0.8}
      zoomToCursor
      autoRotate={free && spin}
      autoRotateSpeed={0.35}
      minDistance={1.2}
      maxDistance={30}
      maxPolarAngle={Math.PI / 2 - 0.04}
      {...handlers}
    />
  )
}
