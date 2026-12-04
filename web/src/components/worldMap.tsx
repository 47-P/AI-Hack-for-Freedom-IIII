import { useEffect, useMemo, useRef, useState } from 'react'
import { campColor } from '../camps'
import { asset, loadStory } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import type { Article, BlindspotCheck, StorySummary } from '../types'
import { OutletLogo } from './outletLogo'
import { coverageEntries, FoundIcon } from './ui'

/**
 * Who covered a story, on a world map. Each outlet is placed in the country behind it: the state or owner that
 * funds it, or, when the funding is undisclosed or the outlet is independent, the country it is based in
 * (outlets.json: map_country, map_country_basis). Countries take their camp's colour; tap, hover or focus one
 * to see its outlets and how many articles each published on this story. Outlets that only the follow-up search
 * found (blindspot_check.found) are placed too, marked as found by that search rather than counted in the sample.
 * Colours only tell camps apart. The map is never mirrored in right-to-left mode, since it is geography.
 */

type Geo = { w: number; h: number; countries: { i: string; a: string; n: string; d: string; x: number; y: number }[] }
let geoP: Promise<Geo | null> | null = null
const loadGeo = () =>
  (geoP ??= fetch(asset('geo/world-110m.json'))
    .then((r) => (r.ok ? (r.json() as Promise<Geo>) : null))
    .catch(() => null))

type OutletRow = { id: string; camp: string; n: number; found: number }
type Found = NonNullable<BlindspotCheck['found']>
type Place = { iso: string; outlets: OutletRow[]; total: number; camps: [string, number][]; basis: Set<string> }

function usePlaces(articles: Article[] | null, found: Found) {
  const meta = useMeta()
  return useMemo(() => {
    if (!articles) return null
    const byOutlet = new Map<string, { n: number; found: number }>()
    const row = (id: string) => byOutlet.get(id) || byOutlet.set(id, { n: 0, found: 0 }).get(id)!
    for (const a of articles) row(a.outlet_id).n++
    for (const f of found) row(f.outlet_id).found++
    const places = new Map<string, Place>()
    for (const [id, { n, found: fn }] of byOutlet) {
      const o = meta.outlet(id)
      const iso = o?.map_country
      if (!o || !iso) continue
      const p = places.get(iso) || { iso, outlets: [], total: 0, camps: [], basis: new Set<string>() }
      p.outlets.push({ id, camp: o.camp, n, found: fn })
      p.total += n + fn
      p.basis.add(o.map_country_basis || 'base')
      places.set(iso, p)
    }
    for (const p of places.values()) {
      p.outlets.sort((a, b) => b.n + b.found - a.n - a.found)
      const c = new Map<string, number>()
      for (const o of p.outlets) c.set(o.camp, (c.get(o.camp) || 0) + o.n + o.found)
      p.camps = [...c.entries()].sort((a, b) => b[1] - a[1])
    }
    return places
  }, [articles, found, meta])
}

/** Country names in the reader's language, from the browser. */
function useCountryName() {
  const { lang } = useI18n()
  return useMemo(() => {
    let dn: Intl.DisplayNames | null = null
    try { dn = new Intl.DisplayNames([lang], { type: 'region' }) } catch { dn = null }
    return (a2: string, fallback: string) => {
      try { return (a2 && dn?.of(a2)) || fallback } catch { return fallback }
    }
  }, [lang])
}

type Box = [number, number, number, number]

/** A view that frames every country that covered the story, with room around it; never smaller than the Middle East. */
function fitBox(points: { x: number; y: number }[], geo: Geo, ASPECT: number): Box {
  if (!points.length) return [0, 0, geo.w, geo.h]
  let x0 = Math.min(...points.map((p) => p.x)), x1 = Math.max(...points.map((p) => p.x))
  let y0 = Math.min(...points.map((p) => p.y)), y1 = Math.max(...points.map((p) => p.y))
  const pad = 46
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad
  let w = Math.max(x1 - x0, 230), h = Math.max(y1 - y0, 230 / ASPECT)
  if (w / h > ASPECT) h = w / ASPECT
  else w = h * ASPECT
  w = Math.min(w, geo.w); h = Math.min(h, geo.h)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const x = Math.min(Math.max(cx - w / 2, 0), geo.w - w)
  const y = Math.min(Math.max(cy - h / 2, 0), geo.h - h)
  return [x, y, w, h]
}

function useAnimatedBox(target: Box | null) {
  const [box, setBox] = useState<Box | null>(target)
  const from = useRef<Box | null>(target)
  useEffect(() => {
    if (!target) return
    const start = from.current
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!start || still) { from.current = target; setBox(target); return }
    const t0 = performance.now(), dur = 520
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur)
      const e = 1 - Math.pow(1 - k, 3)
      const b = start.map((v, i) => v + (target[i] - v) * e) as Box
      from.current = b
      setBox(b)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.join(',')])
  return box
}

/** For cards that only have the story summary: loads the story's articles once the card is near the screen. */
export function StoryWorldMap({ story, compact = false }: { story: StorySummary; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [d, setD] = useState<{ articles: Article[]; found: Found } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let alive = true
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      loadStory(story.id).then((x) => alive && setD({ articles: x?.articles || [], found: x?.blindspot_check?.found || [] }))
    }, { rootMargin: '300px' })
    io.observe(el)
    return () => { alive = false; io.disconnect() }
  }, [story.id])
  return (
    <div ref={ref}>
      <WorldMap id={story.id} articles={d?.articles || null} found={d?.found} coverage={story.coverage} compact={compact} />
    </div>
  )
}

const NONE: Found = []

export function WorldMap({ id, articles, found = NONE, coverage, compact = false }: {
  id: string
  articles: Article[] | null
  /** Articles the follow-up search found from camps missing in the sample. */
  found?: Found
  coverage: Record<string, number>
  compact?: boolean
}) {
  const { t, tn, list } = useI18n()
  const names = useNames()
  const country = useCountryName()
  const [geo, setGeo] = useState<Geo | null>(null)
  const [failed, setFailed] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [world, setWorld] = useState(false)
  const [px, setPx] = useState(600)
  const stage = useRef<HTMLDivElement>(null)
  const places = usePlaces(articles, found)

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setPx(Math.max(120, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => { loadGeo().then((g) => (g ? setGeo(g) : setFailed(true))) }, [])
  useEffect(() => { setSel(null); setWorld(false) }, [id])

  const byIso = useMemo(() => new Map((geo?.countries || []).map((c) => [c.i, c])), [geo])
  const marks = useMemo(() => {
    if (!geo || !places) return []
    return [...places.values()]
      .map((p) => ({ p, c: byIso.get(p.iso) }))
      .filter((m): m is { p: Place; c: Geo['countries'][number] } => !!m.c)
      .sort((a, b) => b.p.total - a.p.total)
  }, [geo, places, byIso])
  const target = useMemo<Box | null>(() => (geo ? (world ? [0, 0, geo.w, geo.h] : fitBox(marks.map((m) => m.c), geo, compact ? 16 / 9 : 2)) : null), [geo, world, marks, compact])
  const box = useAnimatedBox(target)

  const active = hover || sel
  const activePlace = active ? places?.get(active) : null
  const max = Math.max(1, ...marks.map((m) => m.p.total))
  const scale = box ? box[2] / px : 1 // map units per screen pixel: markers and strokes keep their size at any zoom
  // Pin sizes in screen pixels, then nudged apart where they would overlap (neighbours such as Qatar and the UAE),
  // each keeping a thin line back to its country. Worked out for the view being shown, so it holds at any zoom.
  const pinR = (n: number) => (compact ? 7 : 9) + (compact ? 6 : 9) * Math.sqrt(n / max)
  const tScale = target ? target[2] / px : 1
  const pins = useMemo(() => {
    const ps = marks.map(({ p, c }) => ({ iso: p.iso, tx: c.x / tScale, ty: c.y / tScale, x: c.x / tScale, y: c.y / tScale, r: pinR(p.total) }))
    for (let it = 0; it < 80; it++) {
      for (let i = 0; i < ps.length; i++)
        for (let j = i + 1; j < ps.length; j++) {
          const a = ps[i], b = ps[j]
          let dx = b.x - a.x, dy = b.y - a.y
          let d = Math.hypot(dx, dy)
          const need = a.r + b.r + 3
          if (d >= need) continue
          if (d < 0.01) { dx = 1; dy = 0.3; d = Math.hypot(dx, dy) }
          const push = (need - d) / 2
          a.x -= (dx / d) * push; a.y -= (dy / d) * push
          b.x += (dx / d) * push; b.y += (dy / d) * push
        }
      for (const q of ps) { q.x += (q.tx - q.x) * 0.04; q.y += (q.ty - q.y) * 0.04 }
    }
    return new Map(ps.map((q) => [q.iso, { dx: (q.x - q.tx) * tScale, dy: (q.y - q.ty) * tScale }]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, tScale, compact, max])
  const camps = coverageEntries(coverage)
  // Camps the sample missed but the follow-up search found, with how many articles it found.
  const extra = [...found.reduce((m, f) => (coverage[f.camp] ? m : m.set(f.camp, (m.get(f.camp) || 0) + 1)), new Map<string, number>())]
  const nameOf = (iso: string) => { const c = byIso.get(iso); return c ? country(c.a, c.n) : iso }
  const label = (p: Place) =>
    `${nameOf(p.iso)}: ${tn('articles', p.total)}, ${list(p.outlets.map((o) => names.outlet(o.id)))}${p.outlets.some((o) => o.found) ? ` (${t('foundLater')})` : ''}`

  if (failed) return null
  return (
    <figure className={`wmap${compact ? ' compact' : ''}`}>
      <div className="wmap-stage" dir="ltr" ref={stage}>
        {geo && box ? (
          <svg
            className="wmap-svg"
            viewBox={box.join(' ')}
            preserveAspectRatio="xMidYMid meet"
            role="group"
            aria-label={t('mapLabel')}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              {marks.filter((m) => m.p.camps.length > 1).map((m) => (
                <pattern key={m.p.iso} id={`wm-${id}-${m.p.iso}`} width={6 * scale} height={6 * scale} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width={3 * scale} height={6 * scale} fill={campColor(m.p.camps[0][0])} />
                  <rect x={3 * scale} width={3 * scale} height={6 * scale} fill={campColor(m.p.camps[1][0])} />
                </pattern>
              ))}
            </defs>
            <rect x={0} y={0} width={geo.w} height={geo.h} fill="transparent" onClick={() => setSel(null)} />
            <g className="wmap-land" strokeWidth={0.6 * scale}>
              {geo.countries.map((c) => {
                const p = places?.get(c.i)
                if (p) return null
                return <path key={c.i} d={c.d} />
              })}
            </g>
            <g className="wmap-hit" strokeWidth={0.8 * scale}>
              {marks.map(({ p, c }) => (
                <path
                  key={p.iso}
                  d={c.d}
                  className={active === p.iso ? 'on' : ''}
                  fill={p.camps.length > 1 ? `url(#wm-${id}-${p.iso})` : campColor(p.camps[0][0])}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(p.iso)}
                  onClick={() => setSel((s) => (s === p.iso ? null : p.iso))}
                />
              ))}
            </g>
            <g className="wmap-pins">
              {marks.map(({ p, c }) => {
                const r = pinR(p.total) * scale
                const off = pins.get(p.iso) || { dx: 0, dy: 0 }
                const moved = Math.hypot(off.dx, off.dy) > 2 * scale
                const on = active === p.iso
                return (
                  <g
                    key={p.iso}
                    className={`wmap-pin${on ? ' on' : ''}`}
                    transform={`translate(${c.x + off.dx} ${c.y + off.dy})`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={sel === p.iso}
                    aria-label={label(p)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(p.iso)}
                    onClick={() => setSel((s) => (s === p.iso ? null : p.iso))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel((s) => (s === p.iso ? null : p.iso)) }
                      if (e.key === 'Escape') setSel(null)
                    }}
                  >
                    {moved && <line className="wmap-lead" x1={0} y1={0} x2={-off.dx} y2={-off.dy} strokeWidth={1.2 * scale} />}
                    {moved && <circle className="wmap-anchor" cx={-off.dx} cy={-off.dy} r={2.2 * scale} />}
                    <circle r={r + 6 * scale} className="wmap-pin-hit" />
                    {!compact && <circle r={r} className="wmap-pulse" fill={campColor(p.camps[0][0])} />}
                    <circle r={r} className="wmap-dot" fill={campColor(p.camps[0][0])} stroke="#0D0E10" strokeWidth={1.6 * scale} />
                    <text y={0.36 * r} fontSize={Math.max(10 * scale, r * 0.95)} textAnchor="middle">{p.total}</text>
                  </g>
                )
              })}
            </g>
          </svg>
        ) : (
          <div className="wmap-svg wmap-wait" aria-hidden="true" />
        )}
        {geo && marks.length > 0 && (
          <button type="button" className="wmap-zoom" onClick={() => setWorld((w) => !w)} aria-pressed={world}>
            {world ? t('mapZoomIn') : t('mapWorld')}
          </button>
        )}
      </div>

      <figcaption className="wmap-panel" aria-live="polite">
        {activePlace ? (
          <div className="wmap-card">
            <p className="wmap-card-h">
              <b>{nameOf(activePlace.iso)}</b>
              <span className="muted"> · {tn('articles', activePlace.total)}</span>
              <button type="button" className="wmap-close" onClick={() => { setSel(null); setHover(null) }} aria-label={t('mapClose')}>
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </p>
            <ul className="wmap-outlets">
              {activePlace.outlets.map((o) => (
                <li key={o.id}>
                  <OutletLogo id={o.id} size={20} />
                  <span className="wmap-o-name">{names.outlet(o.id)}</span>
                  <span className="wmap-o-camp"><span className="dot" style={{ background: campColor(o.camp) }} aria-hidden="true" />{names.camp(o.camp)}</span>
                  <span className="wmap-o-n num">
                    {o.n > 0 && o.n}
                    {o.found > 0 && <span className="wmap-o-found" title={t('foundLater')}><FoundIcon />{o.found}<span className="sr-only"> {t('foundLater')}</span></span>}
                  </span>
                </li>
              ))}
            </ul>
            {!compact && (
              <p className="small muted">{t(activePlace.basis.has('base') && !activePlace.basis.has('backer') ? 'mapBasisBase' : activePlace.basis.has('base') ? 'mapBasisMixed' : 'mapBasisBacker')}</p>
            )}
          </div>
        ) : (
          <>
            <ul className="wmap-legend">
              {camps.map(([c, n]) => (
                <li key={c}>
                  <span className="cell" style={{ background: campColor(c) }} aria-hidden="true">{n}</span>
                  <span>{names.camp(c)}</span>
                </li>
              ))}
              {extra.map(([c, n]) => (
                <li key={c} className="found" title={t('foundLater')}>
                  <span className="cell" style={{ background: campColor(c) }} aria-hidden="true">{n}</span>
                  <span>{names.camp(c)}</span>
                  <FoundIcon />
                  <span className="sr-only">{t('foundLater')}</span>
                </li>
              ))}
            </ul>
            {extra.length > 0 && <p className="small muted wmap-hint"><FoundIcon /> {t('mapFound')}</p>}
            {marks.length > 0 && <p className="small muted wmap-hint">{t('mapHint')}</p>}
          </>
        )}
      </figcaption>
    </figure>
  )
}
