import codes from 'i18n-iso-countries/codes.json'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { campColor } from '../camps'
import { asset, loadStory } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import type { Article, BlindspotCheck, StorySummary } from '../types'
import { OutletLogo } from './outletLogo'
import { coverageEntries, FoundIcon } from './ui'

/**
 * Who covered a story, as a bubble chart of flags. Each outlet is counted under the country behind it: the state
 * or owner that funds it, or, when the funding is undisclosed or the outlet is independent, the country it is
 * based in (outlets.json: map_country, map_country_basis). One circle per country, its area in proportion to the
 * number of articles; the ring takes the colours of the camps those articles came from. Tap, hover or focus a
 * circle to see its outlets. Outlets that only the follow-up search found (blindspot_check.found) count too,
 * marked as found by that search. Colours only tell camps apart.
 */

/** ISO alpha-3 (outlets.json map_country) to alpha-2 (flags, country names). Only the code table, not the library. */
const A2 = new Map((codes as string[][]).map(([a2, a3]) => [a3, a2]))
const alpha3ToAlpha2 = (a3: string) => A2.get(a3)

// Square flags, served as plain files at flags/<A2>.svg (see vite.config.ts); the country code shows until one loads.
function Flag({ a2 }: { a2: string }) {
  const [ok, setOk] = useState(true)
  return a2 && ok
    ? <img src={asset(`flags/${a2}.svg`)} alt="" draggable={false} decoding="async" onError={() => setOk(false)} />
    : <span className="fb-code" aria-hidden="true">{a2}</span>
}

type OutletRow = { id: string; camp: string; n: number; found: number }
type Found = NonNullable<BlindspotCheck['found']>
type Place = { iso: string; a2: string; outlets: OutletRow[]; total: number; found: number; camps: [string, number][]; basis: Set<string> }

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
      const p = places.get(iso) || { iso, a2: alpha3ToAlpha2(iso) || '', outlets: [], total: 0, found: 0, camps: [], basis: new Set<string>() }
      p.outlets.push({ id, camp: o.camp, n, found: fn })
      p.total += n + fn
      p.found += fn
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

type Bubble = { iso: string; x: number; y: number; r: number; nw: number }
const NAME_H = 16
const NAME_GAP = 5

let measureCtx: CanvasRenderingContext2D | null = null
function textWidth(s: string) {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return s.length * 7
  measureCtx.font = '600 12px "IBM Plex Sans Arabic", system-ui, sans-serif'
  return Math.ceil(measureCtx.measureText(s).width) + 4
}

/** The name label under a bubble, as a box. */
const nameBox = (b: Bubble) => ({ x0: b.x - b.nw / 2, x1: b.x + b.nw / 2, y0: b.y + b.r + NAME_GAP, y1: b.y + b.r + NAME_GAP + NAME_H })
function circleHitsBox(cx: number, cy: number, r: number, k: { x0: number; x1: number; y0: number; y1: number }, gap: number) {
  const nx = Math.max(k.x0, Math.min(cx, k.x1)), ny = Math.max(k.y0, Math.min(cy, k.y1))
  return Math.hypot(cx - nx, cy - ny) < r + gap
}
function clash(a: Bubble, b: Bubble, gap: number) {
  if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + gap) return true
  const ka = a.nw ? nameBox(a) : null, kb = b.nw ? nameBox(b) : null
  if (ka && circleHitsBox(b.x, b.y, b.r, ka, gap)) return true
  if (kb && circleHitsBox(a.x, a.y, a.r, kb, gap)) return true
  if (ka && kb && ka.x0 < kb.x1 + gap && kb.x0 < ka.x1 + gap && ka.y0 < kb.y1 + 2 && kb.y0 < ka.y1 + 2) return true
  return false
}

/**
 * Packs circles (biggest first, each with its name under it) as close to the middle as they go, searching
 * outwards on a spiral stretched to the box's shape. If the group does not fit the box, the circles shrink and
 * it packs again; names keep their size so they stay readable.
 */
function pack(items: { iso: string; total: number; name: string }[], W: number, H: number, compact: boolean): Bubble[] {
  if (!items.length || W < 10) return []
  const max = Math.max(...items.map((i) => i.total))
  const pad = 10
  const stretch = Math.max(1, Math.min(2.6, W / H))
  let rMax = Math.min(H * (items.length === 1 ? 0.3 : compact ? 0.25 : 0.34), W * (compact ? 0.17 : 0.2))
  const rMin = compact ? 15 : 18
  const gap = compact ? 5 : 8
  let out: Bubble[] = []
  for (let attempt = 0; attempt < 8; attempt++) {
    const placed: Bubble[] = []
    for (const it of items) {
      const r = Math.max(rMin, rMax * Math.sqrt(it.total / max))
      const b: Bubble = { iso: it.iso, x: 0, y: 0, r, nw: compact ? 0 : Math.min(textWidth(it.name), 150) }
      if (placed.length)
        for (let k = 0, a = 0, d = 0; k < 8000; k++, a += 0.2, d += 0.3) {
          b.x = Math.cos(a) * d * stretch
          b.y = Math.sin(a) * d
          if (!placed.some((o) => clash(b, o, gap))) break
        }
      placed.push(b)
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const b of placed) {
      x0 = Math.min(x0, b.x - b.r, b.x - b.nw / 2); x1 = Math.max(x1, b.x + b.r, b.x + b.nw / 2)
      y0 = Math.min(y0, b.y - b.r); y1 = Math.max(y1, b.y + b.r + (b.nw ? NAME_GAP + NAME_H : 4))
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    out = placed.map((b) => ({ ...b, x: b.x - cx + W / 2, y: b.y - cy + H / 2 }))
    const fit = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0))
    if (fit >= 1 || rMax <= rMin) break
    rMax = Math.max(rMin, rMax * Math.max(0.75, fit * 0.97))
  }
  return out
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

/** The ring: one colour per camp, in proportion to its articles in that country. */
function ring(camps: [string, number][]) {
  if (camps.length === 1) return campColor(camps[0][0])
  const total = camps.reduce((n, [, v]) => n + v, 0)
  let at = 0
  const stops = camps.map(([c, v]) => {
    const from = at
    at += (v / total) * 360
    return `${campColor(c)} ${from}deg ${at}deg`
  })
  return `conic-gradient(${stops.join(', ')})`
}

export function WorldMap({ id, articles, found = NONE, coverage, compact = false, legend = true }: {
  id: string
  articles: Article[] | null
  /** Articles the follow-up search found from camps missing in the sample. */
  found?: Found
  coverage: Record<string, number>
  compact?: boolean
  /** The camp key under the chart; the story page shows it in the coverage widget next to it instead. */
  legend?: boolean
}) {
  const { t, tn, list } = useI18n()
  const names = useNames()
  const country = useCountryName()
  const [sel, setSel] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const stage = useRef<HTMLDivElement>(null)
  const places = usePlaces(articles, found)

  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { setSel(null) }, [id])

  const ranked = useMemo(() => [...(places?.values() || [])].sort((a, b) => b.total - a.total || a.iso.localeCompare(b.iso)), [places])
  const nameOf = (p: Place) => country(p.a2, p.iso)
  const bubbles = useMemo(() => pack(ranked.map((p) => ({ ...p, name: nameOf(p) })), size.w, size.h, compact),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ranked, size.w, size.h, compact, country])

  const active = hover || sel
  const activePlace = active ? places?.get(active) : null
  const camps = coverageEntries(coverage)
  // Camps the sample missed but the follow-up search found, with how many articles it found.
  const extra = [...found.reduce((m, f) => (coverage[f.camp] ? m : m.set(f.camp, (m.get(f.camp) || 0) + 1)), new Map<string, number>())]
  const label = (p: Place) =>
    `${nameOf(p)}: ${tn('articles', p.total)}, ${list(p.outlets.map((o) => names.outlet(o.id)))}${p.found ? ` (${t('foundLater')})` : ''}`
  const toggle = (iso: string) => setSel((s) => (s === iso ? null : iso))

  return (
    <figure className={`wmap fbub${compact ? ' compact' : ''}`}>
      <div className="fb-stage" dir="ltr" ref={stage} role="group" aria-label={t('mapLabel')} onPointerLeave={() => setHover(null)} onClick={(e) => e.target === e.currentTarget && setSel(null)}>
        {!places && <div className="fb-wait" aria-hidden="true" />}
        {bubbles.map((b, i) => {
          const p = places!.get(b.iso)!
          const on = active === b.iso
          return (
            <button
              key={b.iso}
              type="button"
              className={`fb${on ? ' on' : ''}${active && !on ? ' dim' : ''}`}
              style={{ left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2, background: ring(p.camps), animationDelay: `${i * 45}ms` }}
              aria-pressed={sel === b.iso}
              aria-label={label(p)}
              title={nameOf(p)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(b.iso)}
              onClick={() => toggle(b.iso)}
              onKeyDown={(e) => e.key === 'Escape' && setSel(null)}
            >
              <span className="fb-flag"><Flag a2={p.a2} /></span>
              <span className="fb-n" style={{ fontSize: Math.max(11, Math.min(15, b.r * 0.34)) }}>{p.total}</span>
              {p.found > 0 && <span className="fb-found"><FoundIcon size={11} /></span>}
              {b.nw > 0 && <span className="fb-name" style={{ width: b.nw }}>{nameOf(p)}</span>}
            </button>
          )
        })}
      </div>

      <figcaption className="wmap-panel" aria-live="polite">
        {activePlace ? (
          <div className="wmap-card">
            <p className="wmap-card-h">
              <span className="fb-mini"><Flag a2={activePlace.a2} /></span>
              <b>{nameOf(activePlace)}</b>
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
            {legend && <ul className="wmap-legend">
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
            </ul>}
            {extra.length > 0 && <p className="small muted wmap-hint"><FoundIcon /> {t('mapFound')}</p>}
            {ranked.length > 0 && <p className="small muted wmap-hint">{t('mapHint')}</p>}
          </>
        )}
      </figcaption>
    </figure>
  )
}
