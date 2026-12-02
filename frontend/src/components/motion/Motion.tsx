import { useRef, type ElementType, type ReactNode } from 'react'
import { gsap, MQ, motion, SplitText, useGSAP } from '../../lib/motion'

/*
 * Composants d'animation réutilisables (GSAP).
 * - Chaque composant crée ses animations dans useGSAP (contexte nettoyé automatiquement au démontage :
 *   pas de ScrollTrigger dupliqué ni de fuite mémoire lors des changements de page).
 * - gsap.matchMedia(MQ.motion) : rien n'est animé si l'utilisateur préfère réduire les animations ;
 *   le contenu reste alors simplement visible.
 * - Seules les propriétés transform / opacity / clip-path sont animées (fluide, sans reflow).
 */

type Tag = ElementType

// ---------- Titre révélé ligne par ligne (SplitText + masque) ----------
export function AnimatedHeading({ as: Component = 'h2', children, className = '', delay = 0, scroll = true }: {
  as?: Tag; children: ReactNode; className?: string; delay?: number; scroll?: boolean
}) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      if (!ref.current) return
      const split = SplitText.create(ref.current, { type: 'lines', mask: 'lines', linesClass: 'split-line' })
      gsap.from(split.lines, {
        yPercent: 110, duration: motion.duration.slow, ease: motion.ease.expo, stagger: motion.stagger.base, delay,
        scrollTrigger: scroll ? { trigger: ref.current, start: 'top 85%', once: true } : undefined,
      })
      return () => split.revert()
    })
    return () => mm.revert()
  }, { scope: ref })
  return <Component ref={ref} className={className}>{children}</Component>
}

// ---------- Apparition simple (fondu + léger déplacement) au défilement ----------
export function Reveal({ as: Component = 'div', children, className = '', delay = 0, y = 28, scroll = true, ...rest }: {
  as?: Tag; children?: ReactNode; className?: string; delay?: number; y?: number; scroll?: boolean
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      gsap.from(ref.current, {
        opacity: 0, y, duration: motion.duration.base, ease: motion.ease.out, delay,
        scrollTrigger: scroll ? { trigger: ref.current, start: 'top 88%', once: true } : undefined,
      })
    })
    return () => mm.revert()
  }, { scope: ref })
  return <Component ref={ref} className={className} {...rest}>{children}</Component>
}

// ---------- Apparition en cascade des enfants marqués [data-stagger] ----------
export function StaggerReveal({ as: Component = 'div', children, className = '', selector = '[data-stagger]', y = 36, deps = [] }: {
  as?: Tag; children: ReactNode; className?: string; selector?: string; y?: number; deps?: unknown[]
}) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      const items = ref.current?.querySelectorAll(selector)
      if (!items?.length) return
      gsap.from(items, {
        opacity: 0, y, duration: motion.duration.base, ease: motion.ease.out, stagger: motion.stagger.base,
        scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
      })
    })
    return () => mm.revert()
  }, { scope: ref, dependencies: deps })
  return <Component ref={ref} className={className}>{children}</Component>
}

// ---------- Image révélée par un masque (clip-path) puis légère mise à l'échelle ----------
export function ImageReveal({ src, srcSet, sizes, alt, className = '', imgClassName = '', from = 'bottom', delay = 0, scroll = true, eager = false }: {
  src: string; srcSet?: string; sizes?: string; alt: string; className?: string; imgClassName?: string
  from?: 'bottom' | 'left' | 'right'; delay?: number; scroll?: boolean; eager?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(MQ.motion, () => {
      const start = { bottom: 'inset(100% 0% 0% 0%)', left: 'inset(0% 100% 0% 0%)', right: 'inset(0% 0% 0% 100%)' }[from]
      const tl = gsap.timeline({ delay, scrollTrigger: scroll ? { trigger: ref.current, start: 'top 85%', once: true } : undefined })
      tl.fromTo(ref.current, { clipPath: start }, { clipPath: 'inset(0% 0% 0% 0%)', duration: motion.duration.cinematic, ease: motion.ease.expo })
        .from(ref.current!.querySelector('img'), { scale: 1.25, duration: motion.duration.cinematic * 1.2, ease: motion.ease.expo }, 0)
    })
    return () => mm.revert()
  }, { scope: ref })
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <img src={src} srcSet={srcSet} sizes={sizes} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className={`h-full w-full object-cover ${imgClassName}`} />
    </div>
  )
}
