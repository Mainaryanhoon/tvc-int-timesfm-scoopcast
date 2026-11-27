'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const EASING = 'cubic-bezier(0.2, 0, 0, 1)'

export function Ripple({ className, opacity = 0.14 }: { className?: string; opacity?: number }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const host = ref.current
    const surface = host?.parentElement
    if (!host || !surface) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    function handlePointerDown(event: PointerEvent) {
      if (event.button !== 0 || reducedMotion.matches || !host || !surface) return
      if ((surface as HTMLButtonElement).disabled) return
      const rect = surface.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y))
      const wave = document.createElement('span')
      wave.className = 'md-ripple-wave'
      wave.style.width = wave.style.height = `${radius * 2}px`
      wave.style.left = `${x - radius}px`
      wave.style.top = `${y - radius}px`
      host.appendChild(wave)

      const grow = wave.animate(
        [
          { transform: 'scale(0.2)', opacity },
          { transform: 'scale(1)', opacity },
        ],
        { duration: 450, easing: EASING, fill: 'forwards' },
      )

      const release = () => {
        window.removeEventListener('pointerup', release)
        window.removeEventListener('pointercancel', release)
        grow.finished
          .then(() => wave.animate([{ opacity }, { opacity: 0 }], { duration: 250, easing: EASING, fill: 'forwards' }).finished)
          .then(() => wave.remove())
          .catch(() => wave.remove())
      }
      window.addEventListener('pointerup', release)
      window.addEventListener('pointercancel', release)
    }

    surface.addEventListener('pointerdown', handlePointerDown)
    return () => surface.removeEventListener('pointerdown', handlePointerDown)
  }, [opacity])

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]', className)}
    />
  )
}
