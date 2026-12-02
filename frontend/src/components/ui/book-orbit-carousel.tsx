import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { gsap, ScrollTrigger } from '../../lib/motion'

/*
 * Carrousel en orbite (« Coups de cœur »).
 * Adapté du composant « Dish Orbit Carousel » (21st.dev) : les assiettes sont devenues des couvertures de livres,
 * le chef l'auteur, le restaurant le rayon. Textes en français, couleurs et police de Dar Lektab, aucune image
 * ni police embarquée en base64 (les couvertures viennent de l'API).
 *
 * Fonctionnement : la section reste fixée sous l'en-tête pendant que la page défile ; chaque portion de défilement
 * fait passer au livre suivant (la couverture sort en orbite par le haut, la suivante entre de l'autre côté,
 * le titre s'efface puis revient, la carte change en fondu, l'arc coloré tourne et prend la teinte du livre).
 * Flèches, vignettes, points, flèches du clavier et glissement du doigt changent aussi de livre.
 * Pas de boucle infinie : en haut de la section, la page continue de remonter normalement.
 */

export type OrbitBook = {
  id: number
  /** Ligne fine du titre (ex. l'auteur). */
  title: string
  /** Ligne épaisse du titre (ex. le titre du livre). */
  subtitle: string
  image: string
  alt?: string
  /** Petite ligne au-dessus du titre. */
  eyebrow?: string
  /** Libellé sous la vignette. */
  label?: string
  /** Grand chiffre de la carte (ex. nombre d'emprunts) et son libellé. */
  stat: number
  statLabel: string
  /** Nom en gras de la carte (ex. le rayon) et ligne en dessous. */
  heading: string
  subheading?: string
  description: string
  /** Onglet « Détails ». */
  details?: string[]
  /** Ligne d'état sous la description (ex. disponibilité). */
  status?: string
  /** Liens d'action. */
  primary: { label: string; to: string }
  secondary?: { label: string; to: string }
  /** Couleur de l'arc et du badge (hexadécimal, pour que GSAP puisse l'animer). */
  accent: string
}

export type BookOrbitCarouselProps = {
  books: OrbitBook[]
  /** Hauteur de la scène (une longueur définie). */
  height?: string
  /** Hauteur de l'en-tête fixe du site : la scène se fixe juste en dessous. */
  offset?: number
  className?: string
  ariaLabel?: string
}

// #region carousel
function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0
  return ((Math.round(i) % n) + n) % n
}

function stepDirection(from: number, to: number, n: number): 1 | -1 {
  if (n <= 0) return 1
  const fwd = (((to - from) % n) + n) % n
  return fwd <= n - fwd ? 1 : -1
}

function stripStart(index: number, n: number, visible: number): number {
  if (n <= visible) return 0
  return Math.max(0, Math.min(index - 1, n - visible))
}

function fitSize(chars: number, max: number, width: number, em: number): number {
  return Math.min(max, width / (Math.max(1, chars) * em))
}

/** L'arc pastel : un trait épais le long du cercle d'orbite, effilé aux deux bouts. Angles en degrés (0 = droite, 90 = bas). */
function arcPath(a0: number, a1: number, cx: number, cy: number, r: number, w: number, steps = 48): string {
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180
    const h = (w / 2) * Math.pow(Math.sin(Math.PI * t), 0.45)
    const c = Math.cos(a)
    const s = Math.sin(a)
    outer.push((cx + c * (r + h)).toFixed(1) + ' ' + (cy + s * (r + h)).toFixed(1))
    inner.push((cx + c * (r - h)).toFixed(1) + ' ' + (cy + s * (r - h)).toFixed(1))
  }
  return 'M' + outer.join('L') + 'L' + inner.reverse().join('L') + 'Z'
}

const ARC_REST = [[50, 98], [46, 124], [60, 126], [40, 100]]
function arcRest(index: number): number[] {
  return ARC_REST[((index % ARC_REST.length) + ARC_REST.length) % ARC_REST.length]
}
const ARC_SWEEP = [38, 146]
// #endregion

const ORBIT_X = 299
const ORBIT_Y = -450
const ORBIT_R = 650
const SCROLL_PER_BOOK = 0.7 // hauteurs de scène de défilement par livre
const SWING = 50 // degrés parcourus par la couverture autour du pivot
const ITEM = 118 // pas des vignettes (px du canevas)
const VISIBLE = 4

// Les couleurs du composant d'origine (variables shadcn) sont reliées aux jetons de Dar Lektab
const CSS =
  '.dsh-trk{position:relative;width:100%}' +
  '.dsh-root{position:sticky;overflow:hidden;width:100%;background:var(--surface-2);color:var(--ink);' +
  'font-family:var(--font-sans);container-type:inline-size;-webkit-tap-highlight-color:transparent}' +
  '.dsh-root *{box-sizing:border-box}' +
  '.dsh-root:focus-visible{outline:2px solid var(--color-brand-700);outline-offset:-4px}' +
  '.dsh-canvas{position:absolute;left:50%;top:50%;width:960px;height:520px;transform:translate(-50%,-50%) scale(var(--dsh-s,1));transform-origin:50% 50%}' +
  '.dsh-arc{position:absolute;left:0;top:0;width:960px;height:520px;overflow:visible;pointer-events:none}' +
  '.dsh-btn{appearance:none;border:0;background:none;color:inherit;font:inherit;padding:0;margin:0;cursor:pointer}' +
  '.dsh-btn:focus-visible,.dsh-link:focus-visible{outline:2px solid var(--color-brand-700);outline-offset:3px;border-radius:10px}' +
  '.dsh-ico{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
  '.dsh-pager{position:absolute;left:76px;top:172px;display:flex;flex-direction:column;align-items:center;gap:7px}' +
  '.dsh-dot{width:14px;height:10px;display:grid;place-items:center;transition:height .45s cubic-bezier(.3,.7,.2,1)}' +
  '.dsh-dot i{display:block;width:3px;height:3px;border-radius:3px;background:var(--ink);opacity:.45;transition:height .45s cubic-bezier(.3,.7,.2,1),opacity .3s}' +
  '.dsh-dot[aria-current] i{height:22px;opacity:.9}' +
  '.dsh-dot[aria-current]{height:26px}' +
  '.dsh-plates{position:absolute;left:130px;top:82px;width:245px;height:245px;touch-action:pan-y}' +
  '.dsh-orbit{position:absolute;inset:0;transform-origin:69% -217%;visibility:hidden;will-change:transform}' +
  '.dsh-orbit>img{display:block;width:245px;height:245px;max-width:none;object-fit:contain;user-select:none;-webkit-user-drag:none;' +
  'filter:drop-shadow(0 18px 22px rgba(0,0,0,.28)) drop-shadow(0 3px 5px rgba(0,0,0,.14))}' +
  '.dsh-head{position:absolute;left:388px;top:96px;width:330px;height:150px}' +
  '.dsh-hd{position:absolute;inset:0;visibility:hidden}' +
  '.dsh-eye{font-size:12.5px;font-weight:600;letter-spacing:.01em;margin:0 0 4px 2px;color:var(--color-accent-700)}' +
  '.dsh-t1,.dsh-t2{display:block;white-space:nowrap;line-height:1;text-transform:uppercase;margin:0}' +
  '.dsh-t1{font-weight:300;letter-spacing:-.015em;margin-top:6px}' +
  '.dsh-t2{font-weight:800;letter-spacing:-.025em;margin-top:6px;color:var(--color-brand-800)}' +
  '.dark .dsh-t2{color:var(--ink)}' +
  '.dsh-acts{position:absolute;left:396px;top:280px;display:flex;gap:28px;font-size:13px;font-weight:600}' +
  '.dsh-link{display:inline-flex;align-items:center;gap:9px;padding:4px 0;color:inherit;text-decoration:none}' +
  '.dsh-link:hover span{text-decoration:underline;text-underline-offset:3px}' +
  '.dsh-link .dsh-ico{width:14px;height:14px}' +
  '.dsh-card{position:absolute;left:722px;top:117px;width:223px;padding:18px 20px 20px;border-radius:20px;' +
  'background:color-mix(in oklab,var(--surface) 80%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);' +
  'box-shadow:0 1px 0 color-mix(in oklab,var(--ink) 6%,transparent) inset,0 18px 40px -24px rgba(0,0,0,.25)}' +
  '.dsh-tabs{display:flex;justify-content:space-between;padding:0 6px 0 20px;font-size:12px;margin-bottom:20px}' +
  '.dsh-tab{color:var(--ink-3);font-weight:500;padding:3px 0}' +
  '.dsh-tab[aria-selected=true]{color:var(--ink);font-weight:600}' +
  '.dsh-bodies{display:grid}' +
  '.dsh-body{grid-area:1/1;visibility:hidden}' +
  '.dsh-rate{position:relative;height:62px;margin:0 0 14px 6px;display:flex;align-items:flex-start;gap:12px}' +
  '.dsh-badge{position:relative;width:46px;height:62px;border-radius:10px;flex:none}' +
  '.dsh-num{position:absolute;left:10px;top:4px;font-size:34px;font-weight:700;letter-spacing:-.04em;line-height:1;color:#1f241f}' +
  '.dsh-statl{font-size:11px;line-height:1.3;color:var(--ink-2);margin-top:30px}' +
  '.dsh-chef{font-size:18px;font-weight:600;letter-spacing:-.01em;margin:0}' +
  '.dsh-kit{font-size:10.5px;color:var(--ink-3);margin:3px 0 12px}' +
  '.dsh-desc{font-size:12.5px;line-height:1.4;margin:0;min-height:52px;color:var(--ink-2)}' +
  '.dsh-ing{display:flex;flex-wrap:wrap;gap:5px;margin:0;padding:0;list-style:none;min-height:52px}' +
  '.dsh-ing li{font-size:11px;padding:4px 9px;border-radius:99px;background:color-mix(in oklab,var(--ink) 7%,transparent)}' +
  '.dsh-status{display:flex;align-items:center;gap:7px;margin-top:16px;font-size:11.5px;font-weight:600;color:var(--color-brand-700)}' +
  '.dark .dsh-status{color:var(--color-brand-300)}' +
  '.dsh-status i{width:7px;height:7px;border-radius:9px;background:var(--color-brand-500)}' +
  '.dsh-strip{position:absolute;left:130px;top:362px;width:550px;height:122px;display:flex;align-items:center}' +
  '.dsh-arrow{width:36px;height:36px;display:grid;place-items:center;flex:none}' +
  '.dsh-arrow svg{width:12px;height:16px;fill:currentColor}' +
  '.dsh-win{position:relative;width:' + ITEM * VISIBLE + 'px;height:122px;overflow:hidden;flex:none;margin:0 2px;' +
  '-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}' +
  '.dsh-track{position:absolute;left:0;top:0;display:flex;transition:transform .6s cubic-bezier(.65,0,.35,1)}' +
  '.dsh-th{width:' + ITEM + 'px;height:122px;display:flex;justify-content:center;padding-top:3px}' +
  '.dsh-th .dsh-btn{width:84px;height:116px;border-radius:14px;display:flex;flex-direction:column;align-items:center;gap:6px;padding-top:8px;transition:background .45s}' +
  '.dsh-th .dsh-btn[aria-current]{background:var(--surface);box-shadow:0 10px 24px -16px rgba(0,0,0,.3)}' +
  '.dsh-th img{width:56px;height:56px;max-width:none;object-fit:contain;filter:drop-shadow(0 4px 6px rgba(0,0,0,.2));transition:transform .45s}' +
  '.dsh-th .dsh-btn[aria-current] img{transform:scale(1.06)}' +
  '.dsh-th span{font-size:10px;line-height:1.25;text-align:center;font-weight:500;color:var(--ink-2);max-width:80px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
  '.dsh-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
  '@container (max-width:639px){' +
  '.dsh-canvas{position:relative;left:auto;top:auto;width:100%;height:auto;transform:none;display:flex;flex-direction:column;align-items:center;padding:14px 16px 18px}' +
  '.dsh-arc{width:200%;height:auto;left:-60%;top:-30px}' +
  '.dsh-pager{left:14px;top:120px}' +
  '.dsh-plates{position:relative;left:auto;top:auto;width:min(46vw,26svh);height:min(46vw,26svh)}' +
  '.dsh-orbit>img{width:100%;height:100%}' +
  '.dsh-head{position:relative;left:auto;top:auto;width:100%;height:118px;margin-top:8px}' +
  '.dsh-hd{text-align:center;transform:scale(.74);transform-origin:50% 0}' +
  '.dsh-acts{position:relative;left:auto;top:auto;margin-top:2px}' +
  '.dsh-card{position:relative;left:auto;top:auto;width:100%;max-width:420px;margin-top:10px;padding:14px 18px 16px}' +
  '.dsh-tabs{margin-bottom:12px}' +
  '.dsh-strip{display:none}' +
  '}' +
  '@media (prefers-reduced-motion:reduce){.dsh-track,.dsh-dot,.dsh-dot i,.dsh-th .dsh-btn,.dsh-th img{transition:none}}'

const HIDE_1 = 'inset(0% 0% 0% 100%)' // ligne fine : entre par la droite
const HIDE_2 = 'inset(0% 100% 0% 0%)' // ligne épaisse : entre par la gauche
const SHOW = 'inset(0% 0% 0% 0%)'

const ArrowIcon = () => <svg className="dsh-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
const ShelfIcon = () => <svg className="dsh-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16M9 4v16M14 5l4 15M3 20h18" /></svg>

export function BookOrbitCarousel({ books, height = '100svh', offset = 0, className, ariaLabel = 'Coups de cœur' }: BookOrbitCarouselProps) {
  const n = books.length
  const [index, setIndex] = useState(0)
  const [tab, setTab] = useState<'resume' | 'details'>('resume')

  const trackRef = useRef<HTMLDivElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const stRef = useRef<ScrollTrigger | null>(null)
  const segRef = useRef(0)
  const indexRef = useRef(0)
  const orbits = useRef<(HTMLDivElement | null)[]>([])
  const heads = useRef<(HTMLDivElement | null)[]>([])
  const bodies = useRef<(HTMLDivElement | null)[]>([])
  const arcRef = useRef<SVGPathElement | null>(null)
  const arc = useRef({ a0: 0, a1: 0 })
  const shown = useRef(-1)
  const dirRef = useRef<1 | -1>(1)
  const tlRef = useRef<ReturnType<typeof gsap.timeline> | null>(null)
  const reducedRef = useRef(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  // Adapte le canevas de 960 × 520 à la scène (mesuré uniquement au redimensionnement)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const fit = () => el.style.setProperty('--dsh-s', String(Math.min(el.clientWidth / 960, el.clientHeight / 520, 1.6)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => { reducedRef.current = mq.matches }
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // Le changement : tous les livres sont dans le DOM ; GSAP ne déplace que le sortant et l'entrant
  useLayoutEffect(() => {
    const from = shown.current
    const to = index
    const parts = (i: number) => {
      const head = heads.current[i]
      return {
        orbit: orbits.current[i],
        head,
        eye: head?.querySelector('.dsh-eye') ?? null,
        t1: head?.querySelector('.dsh-t1') ?? null,
        t2: head?.querySelector('.dsh-t2') ?? null,
        body: bodies.current[i],
      }
    }
    const drawArc = () => arcRef.current?.setAttribute('d', arcPath(arc.current.a0, arc.current.a1, ORBIT_X, ORBIT_Y, ORBIT_R, 118))
    const rest = arcRest(to)
    const tint = books[to]?.accent ?? 'transparent'
    if (tlRef.current) tlRef.current.progress(1).kill()
    const b = parts(to)
    if (from === -1 || from === to || reducedRef.current) {
      for (let i = 0; i < n; i++) if (i !== to) {
        const p = parts(i)
        gsap.set([p.orbit, p.head, p.body], { autoAlpha: 0 })
      }
      gsap.set([b.orbit, b.head, b.body, b.eye], { autoAlpha: 1, rotation: 0, y: 0 })
      gsap.set([b.t1, b.t2], { clipPath: SHOW })
      arc.current.a0 = rest[0]
      arc.current.a1 = rest[1]
      drawArc()
      if (arcRef.current) gsap.set(arcRef.current, { fill: tint })
      shown.current = to
      return
    }
    const a = parts(from)
    const d = dirRef.current
    const tl = gsap.timeline({ onComplete: () => { tlRef.current = null } })
    tlRef.current = tl
    // couverture : sort par le haut sur l'orbite, la suivante entre de l'autre côté
    tl.to(a.orbit, { rotation: SWING * d, duration: 0.62, ease: 'power2.in' }, 0)
      .set(a.orbit, { autoAlpha: 0, rotation: 0 }, 0.62)
      .fromTo(b.orbit, { autoAlpha: 1, rotation: -SWING * d }, { rotation: 0, duration: 0.95, ease: 'power3.out' }, 0.3)
    // titre : la ligne fine s'efface vers la droite, l'épaisse vers la gauche, puis les suivantes apparaissent
    tl.to(a.t1, { clipPath: HIDE_1, duration: 0.42, ease: 'power2.in' }, 0)
      .to(a.t2, { clipPath: HIDE_2, duration: 0.42, ease: 'power2.in' }, 0.06)
      .to(a.eye, { autoAlpha: 0, duration: 0.25 }, 0)
      .set(a.head, { autoAlpha: 0 }, 0.5)
      .set(b.head, { autoAlpha: 1 }, 0.5)
      .fromTo(b.eye, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 0.55)
      .fromTo(b.t1, { clipPath: HIDE_1 }, { clipPath: SHOW, duration: 0.7, ease: 'power3.out' }, 0.55)
      .fromTo(b.t2, { clipPath: HIDE_2 }, { clipPath: SHOW, duration: 0.7, ease: 'power3.out' }, 0.62)
    // carte : fondu enchaîné, les lignes entrantes montent l'une après l'autre
    tl.to(a.body, { autoAlpha: 0, y: -6, duration: 0.3, ease: 'power1.in' }, 0.05)
      .set(b.body, { autoAlpha: 1, y: 0 }, 0.4)
    if (b.body) tl.fromTo(b.body.children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power2.out' }, 0.4)
    // l'arc s'étire avec les couvertures puis se pose sur la portion du livre suivant, en changeant de couleur
    tl.to(arc.current, { a0: ARC_SWEEP[0], a1: ARC_SWEEP[1], duration: 0.6, ease: 'power2.inOut', onUpdate: drawArc }, 0)
      .to(arc.current, { a0: rest[0], a1: rest[1], duration: 0.85, ease: 'power3.out', onUpdate: drawArc }, 0.6)
    if (arcRef.current) tl.to(arcRef.current, { fill: tint, duration: 1.1, ease: 'power1.inOut' }, 0.1)
    shown.current = to
  }, [index, n, books])

  useEffect(() => () => { tlRef.current?.kill() }, [])

  const select = (next: number, dir: 1 | -1) => {
    if (next === indexRef.current) return
    dirRef.current = dir
    indexRef.current = next
    setIndex(next)
  }

  // Le défilement de la page fait avancer les livres : une portion de défilement par livre, avec aimantation
  const steps = Math.max(0, n - 1)
  useEffect(() => {
    const track = trackRef.current
    if (!track || steps < 1) return
    const trigger = ScrollTrigger.create({
      trigger: track,
      start: `top ${offset}px`,
      end: 'bottom bottom',
      snap: { snapTo: 1 / steps, duration: { min: 0.3, max: 0.8 }, delay: 0.08, ease: 'power2.inOut' },
      onUpdate: (self) => {
        const seg = Math.round(self.progress * steps)
        if (seg === segRef.current) return
        const dir = seg > segRef.current ? 1 : -1
        segRef.current = seg
        select(wrapIndex(seg, n), dir)
      },
    })
    stRef.current = trigger
    return () => {
      trigger.kill()
      stRef.current = null
    }
  }, [steps, n, offset])

  // Boutons, clavier et glissement : on va au livre et on déplace le défilement sur sa portion
  const go = (to: number, dir?: 1 | -1) => {
    if (n < 2) return
    const next = Math.max(0, Math.min(n - 1, to))
    if (next === index) return
    const st = stRef.current
    if (st) {
      const y = st.scroll()
      if (y >= st.start - 1 && y <= st.end + 1) {
        segRef.current = next
        st.scroll(st.start + ((st.end - st.start) * next) / steps)
      }
    }
    select(next, dir ?? stepDirection(index, next, n))
  }
  const step = (d: 1 | -1) => go(index + d, d)

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  }
  const onPointerDown = (e: PointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY } }
  const onPointerUp = (e: PointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.4) step(dx < 0 ? 1 : -1)
  }

  const start = stripStart(index, n, VISIBLE)
  const book = books[index]
  const stage = `calc(${height} - ${offset}px)`

  return (
    <div ref={trackRef} className={'dsh-trk' + (className ? ' ' + className : '')} style={{ height: `calc(${stage} * ${1 + steps * SCROLL_PER_BOOK})` }}>
      <div
        ref={rootRef}
        className="dsh-root"
        style={{ height: stage, top: offset }}
        role="region"
        aria-roledescription="carrousel"
        aria-label={ariaLabel}
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <style>{CSS}</style>

        <div className="dsh-canvas">
          <svg className="dsh-arc" viewBox="0 0 960 520" aria-hidden="true">
            <path ref={arcRef} style={{ opacity: 0.38 }} />
          </svg>

          <div className="dsh-pager" role="tablist" aria-label="Choisir un livre">
            {books.map((b, i) => (
              <button key={b.id} type="button" role="tab" className="dsh-btn dsh-dot" aria-selected={i === index}
                aria-current={i === index ? 'true' : undefined} aria-label={`${b.subtitle}, ${b.title}`} onClick={() => go(i)}>
                <i />
              </button>
            ))}
          </div>

          <div className="dsh-plates" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null }}>
            {books.map((b, i) => (
              <div key={b.id} ref={(el) => { orbits.current[i] = el }} className="dsh-orbit" aria-hidden={i !== index}>
                <img src={b.image} alt={b.alt ?? `Couverture de « ${b.subtitle} »`} width={245} height={245} draggable={false} loading={i < 2 ? 'eager' : 'lazy'} />
              </div>
            ))}
          </div>

          <div className="dsh-head">
            {books.map((b, i) => (
              <div key={b.id} ref={(el) => { heads.current[i] = el }} className="dsh-hd" aria-hidden={i !== index}>
                {b.eyebrow && <p className="dsh-eye">{b.eyebrow}</p>}
                <h3 style={{ margin: 0, font: 'inherit' }}>
                  <span className="dsh-t1" style={{ fontSize: fitSize(b.title.length, 40, 330, 0.58) + 'px' }}>{b.title}</span>
                  <span className="dsh-t2" style={{ fontSize: fitSize(b.subtitle.length, 56, 320, 0.68) + 'px' }}>{b.subtitle}</span>
                </h3>
              </div>
            ))}
          </div>

          {book && (
            <div className="dsh-acts">
              <Link className="dsh-link" to={book.primary.to}><ArrowIcon /><span>{book.primary.label}</span></Link>
              {book.secondary && <Link className="dsh-link" to={book.secondary.to}><ShelfIcon /><span>{book.secondary.label}</span></Link>}
            </div>
          )}

          <div className="dsh-card">
            <div className="dsh-tabs" role="tablist" aria-label="Fiche du livre">
              {(['resume', 'details'] as const).map((t) => (
                <button key={t} type="button" role="tab" className="dsh-btn dsh-tab" aria-selected={tab === t} onClick={() => setTab(t)}>
                  {t === 'resume' ? 'Résumé' : 'Détails'}
                </button>
              ))}
            </div>
            <div className="dsh-bodies">
              {books.map((b, i) => (
                <div key={b.id} ref={(el) => { bodies.current[i] = el }} className="dsh-body" aria-hidden={i !== index}>
                  <div className="dsh-rate">
                    <div className="dsh-badge" style={{ background: b.accent }}>
                      <span className="dsh-num">{b.stat}</span>
                    </div>
                    <span className="dsh-statl">{b.statLabel}</span>
                  </div>
                  <p className="dsh-chef">{b.heading}</p>
                  <p className="dsh-kit">{b.subheading ?? ' '}</p>
                  {tab === 'resume' || !b.details?.length ? (
                    <p className="dsh-desc">{b.description}</p>
                  ) : (
                    <ul className="dsh-ing">{b.details.map((x) => <li key={x}>{x}</li>)}</ul>
                  )}
                  {b.status && <p className="dsh-status"><i aria-hidden="true" />{b.status}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="dsh-strip">
            <button type="button" className="dsh-btn dsh-arrow" aria-label="Livre précédent" onClick={() => step(-1)} disabled={index === 0}>
              <svg viewBox="0 0 12 16" aria-hidden="true"><path d="M11 0v16L0 8z" /></svg>
            </button>
            <div className="dsh-win">
              <div className="dsh-track" style={{ transform: `translateX(${-start * ITEM}px)` }}>
                {books.map((b, i) => (
                  <div key={b.id} className="dsh-th">
                    <button type="button" className="dsh-btn" aria-current={i === index ? 'true' : undefined} onClick={() => go(i)}>
                      <img src={b.image} alt="" width={56} height={56} draggable={false} loading="lazy" />
                      <span>{b.label ?? b.subtitle}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <button type="button" className="dsh-btn dsh-arrow" aria-label="Livre suivant" onClick={() => step(1)} disabled={index === n - 1}>
              <svg viewBox="0 0 12 16" aria-hidden="true"><path d="M1 0v16l11-8z" /></svg>
            </button>
          </div>
        </div>
        <p className="dsh-sr" aria-live="polite">{book ? `Livre ${index + 1} sur ${n} : ${book.subtitle}, ${book.title}` : ''}</p>
      </div>
    </div>
  )
}

export default BookOrbitCarousel
