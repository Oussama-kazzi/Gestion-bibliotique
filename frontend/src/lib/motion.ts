// Moteur d'animation : GSAP + ScrollTrigger + SplitText, enregistrés une seule fois.
// Toutes les animations passent par ce fichier : tokens de durée / easing communs et respect de
// « prefers-reduced-motion » (les animations sont alors remplacées par l'état final).
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)

// Tokens de mouvement : une hiérarchie claire (rapide pour l'interface, plus lent pour la mise en scène)
export const motion = {
  duration: { fast: 0.35, base: 0.7, slow: 1.1, cinematic: 1.5 },
  ease: { out: 'power3.out', expo: 'expo.out', inOut: 'power2.inOut', soft: 'sine.inOut' },
  stagger: { tight: 0.04, base: 0.08, loose: 0.14 },
}

// Conditions de gsap.matchMedia : on n'anime que si l'utilisateur n'a pas demandé moins de mouvement
export const MQ = {
  motion: '(prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
  desktop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
  mobile: '(max-width: 1023px)',
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.(MQ.reduce).matches === true
}

// Recalcule les positions ScrollTrigger quand des images finissent de charger (évite les décalages)
export function refreshOnImages(root: HTMLElement | null) {
  if (!root) return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  const onLoad = () => {
    clearTimeout(timer)
    timer = setTimeout(() => ScrollTrigger.refresh(), 120)
  }
  const images = Array.from(root.querySelectorAll('img'))
  images.forEach((img) => { if (!img.complete) img.addEventListener('load', onLoad, { once: true }) })
  return () => {
    clearTimeout(timer)
    images.forEach((img) => img.removeEventListener('load', onLoad))
  }
}

export { gsap, ScrollTrigger, SplitText, useGSAP }
