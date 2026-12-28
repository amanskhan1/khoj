import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

export type Metrics = {
  fps: number
  avg: number
  min: number
  ms: number
  calls: number
  triangles: number
  geometries: number
  textures: number
  renderer: string
  resolution: string
}

export type Benchmark = {
  duration: number
  fps: number
  min: number
  low1: number
  frameMs: number
  p95: number
  p99: number
  calls: number
  triangles: number
  geometries: number
  textures: number
  resolution: string
  renderer: string
  valid: boolean
}

export const initialMetrics: Metrics = {
  fps: 0,
  avg: 0,
  min: 0,
  ms: 0,
  calls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  renderer: 'Loading',
  resolution: '—',
}

export function Monitor({
  update,
  reset,
  benchStart,
  onBenchmark,
}: {
  update: (m: Metrics) => void
  reset: number
  benchStart: number
  onBenchmark: (result: Benchmark) => void
}) {
  const { gl } = useThree()
  const renderer = useMemo(() => {
    const ctx = gl.getContext()
    const ext = ctx.getExtension('WEBGL_debug_renderer_info')
    return ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(ctx.getParameter(ctx.RENDERER))
  }, [gl])

  const sample = useRef({ last: performance.now(), start: performance.now(), frames: 0, total: 0, min: Infinity })
  const benchmark = useRef<{ start: number; frames: number; slowest: number; times: number[]; valid: boolean } | null>(null)

  useEffect(() => {
    if (benchStart) {
      benchmark.current = { start: performance.now() + 5000, frames: 0, slowest: 0, times: [], valid: !document.hidden }
    }
  }, [benchStart])

  useEffect(() => {
    const visibility = () => {
      if (document.hidden && benchmark.current) benchmark.current.valid = false
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  useEffect(() => {
    sample.current = { last: performance.now(), start: performance.now(), frames: 0, total: 0, min: Infinity }
  }, [reset])

  useFrame((_, delta) => {
    const now = performance.now()
    const s = sample.current
    const b = benchmark.current
    if (b && now >= b.start) {
      b.frames++
      b.slowest = Math.max(b.slowest, delta)
      b.times.push(delta)
      if (document.hidden || delta > 0.25) b.valid = false
      if (now - b.start >= 30000) {
        const elapsed = now - b.start
        const sortedDesc = b.times.slice().sort((a, c) => c - a)
        const slow = sortedDesc.slice(0, Math.max(1, Math.ceil(sortedDesc.length * 0.01)))
        const sortedAsc = b.times.slice().sort((a, c) => a - c)
        onBenchmark({
          duration: elapsed / 1000,
          fps: (b.frames * 1000) / elapsed,
          min: b.slowest ? 1 / b.slowest : 0,
          low1: slow.length / slow.reduce((sum, x) => sum + x, 0),
          frameMs: elapsed / b.frames,
          p95: sortedAsc[Math.min(sortedAsc.length - 1, Math.ceil(sortedAsc.length * 0.95) - 1)] * 1000,
          p99: sortedAsc[Math.min(sortedAsc.length - 1, Math.ceil(sortedAsc.length * 0.99) - 1)] * 1000,
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          renderer,
          resolution: `${gl.domElement.width} × ${gl.domElement.height}`,
          valid: b.valid && elapsed < 32000,
        })
        benchmark.current = null
      }
    }
    s.frames++
    s.total++
    if (now - s.last < 500) return
    const elapsed = now - s.last
    const fps = (s.frames * 1000) / elapsed
    s.min = Math.min(s.min, fps)
    update({
      fps,
      avg: (s.total * 1000) / (now - s.start),
      min: s.min,
      ms: elapsed / s.frames,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      renderer,
      resolution: `${gl.domElement.width} × ${gl.domElement.height}`,
    })
    s.frames = 0
    s.last = now
  })

  return null
}
