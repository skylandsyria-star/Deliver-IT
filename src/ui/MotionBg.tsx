import { useEffect, useRef, useState, type CSSProperties } from 'react'

export function MotionBg({ opacity = 0.5, particles = 30 }: { opacity?: number; particles?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        setMouse({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
      })
    }
    window.addEventListener('mousemove', onMove)
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  const px = (mouse.x - 0.5) * 40
  const py = (mouse.y - 0.5) * 40

  return (
    <div
      ref={ref}
      className="motion-bg"
      aria-hidden="true"
      style={{ opacity, '--mx': `${px}px`, '--my': `${py}px` } as CSSProperties}
    >
      <div className="motion-bg-mesh" />
      <div className="motion-bg-threads" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="motion-bg-thread" style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className="motion-bg-particles" style={{ transform: `translate3d(${px * 0.5}px, ${py * 0.5}px, 0)` }}>
        {Array.from({ length: particles }).map((_, i) => (
          <span key={i} className="motion-bg-particle" style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className="motion-bg-glow" style={{ left: `${mouse.x * 100}%`, top: `${mouse.y * 100}%` }} />
    </div>
  )
}