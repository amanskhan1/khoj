import { useEffect, useRef } from 'react'

type Drop = {
  x: number
  y: number
  len: number
  speed: number
  alpha: number
  width: number
}

/**
 * Crisp canvas monsoon rain for Menu & Splash overlays:
 * short tapered falling streaks instead of continuous full-screen CSS lines.
 */
export function MenuRain({ className = 'menu-rain', density = 95 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    let width = 0
    let height = 0
    let raf = 0
    let last = performance.now()
    const slant = -0.14
    const drops: Drop[] = []

    const spawn = (randomY: boolean): Drop => {
      const near = Math.random() > 0.68
      return {
        x: Math.random() * (width + 180),
        y: randomY ? Math.random() * height : -40 - Math.random() * 80,
        len: near ? 22 + Math.random() * 20 : 12 + Math.random() * 14,
        speed: near ? 680 + Math.random() * 260 : 420 + Math.random() * 190,
        alpha: near ? 0.22 + Math.random() * 0.14 : 0.10 + Math.random() * 0.10,
        width: near ? 1.15 : 0.75,
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drops.length = 0
      const count = Math.min(density, Math.max(45, Math.round((width * height) / 11500)))
      for (let i = 0; i < count; i++) drops.push(spawn(true))
    }

    resize()
    window.addEventListener('resize', resize)

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, width, height)
      ctx.lineCap = 'round'

      for (const d of drops) {
        const dx = d.len * slant
        const dy = d.len
        const grad = ctx.createLinearGradient(d.x - dx, d.y - dy, d.x, d.y)
        grad.addColorStop(0, `rgba(205, 228, 236, 0)`)
        grad.addColorStop(0.7, `rgba(205, 228, 236, ${(d.alpha * 0.65).toFixed(3)})`)
        grad.addColorStop(1, `rgba(228, 244, 248, ${d.alpha.toFixed(3)})`)

        ctx.strokeStyle = grad
        ctx.lineWidth = d.width
        ctx.beginPath()
        ctx.moveTo(d.x - dx, d.y - dy)
        ctx.lineTo(d.x, d.y)
        ctx.stroke()

        d.x += d.speed * slant * dt
        d.y += d.speed * dt
        if (d.y - d.len > height + 20 || d.x < -80) {
          Object.assign(d, spawn(false))
        }
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [density])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
