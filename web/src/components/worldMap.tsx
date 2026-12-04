import codes from 'i18n-iso-countries/codes.json'
import { hierarchy, pack as d3pack } from 'd3-hierarchy'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { campColor } from '../camps'
import { asset, loadStory } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { href } from '../router'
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

type Bubble = { iso: string; x: number; y: number; r: number }
type Cluster = { camp: string; x: number; y: number; r: number }
type Tree = { camp?: string; p?: Place; children?: Tree[] }

/**
 * Packs the circles tightly, clustered by camp (each country goes with the camp most of its articles came from),
 * into a square of side D. A circle's area follows its article count; the smallest are floored at 1/25 of the
 * largest so a flag can still be seen.
 */
function layout(places: Place[], D: number): { bubbles: Bubble[]; clusters: Cluster[] } {
  if (!places.length || D < 40) return { bubbles: [], clusters: [] }
  const max = Math.max(...places.map((p) => p.total))
  const byCamp = new Map<string, Place[]>()
  for (const p of places) {
    const c = p.camps[0]?.[0] || 'unknown'
    byCamp.set(c, [...(byCamp.get(c) || []), p])
  }
  const root = hierarchy<Tree>({ children: [...byCamp].map(([camp, ps]) => ({ camp, children: ps.map((p) => ({ p })) })) })
    .sum((d) => (d.p ? Math.max(d.p.total, max / 25) : 0))
    .sort((x, y) => (y.value || 0) - (x.value || 0))
  const packed = d3pack<Tree>().size([D, D]).padding((n) => (n.depth === 0 ? Math.max(4, D * 0.018) : 2.5))(root)
  const bubbles: Bubble[] = []
  const clusters: Cluster[] = []
  for (const n of packed.descendants()) {
    if (n.data.p) bubbles.push({ iso: n.data.p.iso, x: n.x, y: n.y, r: n.r })
    else if (n.data.camp) clusters.push({ camp: n.data.camp, x: n.x, y: n.y, r: n.r })
  }
  return { bubbles, clusters }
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
  /** The front page's small charts: show the camp key under the chart (the full chart has its key beside it). */
  legend?: boolean
}) {
  const { t, tn, list, lang } = useI18n()
  const names = useNames()
  const country = useCountryName()
  const [sel, setSel] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const places = usePlaces(articles, found)

  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { setSel(null) }, [id])

  const ranked = useMemo(() => [...(places?.values() || [])].sort((a, b) => b.total - a.total || a.iso.localeCompare(b.iso)), [places])
  const nameOf = (p: Place) => country(p.a2, p.iso)
  // The key sits beside the chart when there is room, under it otherwise; the front page's small cards have none.
  const side = !compact && width >= 520
  const D = compact ? Math.min(width, 240) : side ? Math.min(420, width - 220) : Math.min(width, 380)
  const { bubbles, clusters } = useMemo(() => layout(ranked, D), [ranked, D])

  const active = hover || sel
  // Hovering shows a card with the country's outlets; clicking opens its reports under the chart.
  const hoverPlace = hover && hover !== sel ? places?.get(hover) : null
  const hoverBubble = hover ? bubbles.find((b) => b.iso === hover) : null
  const activePlace = sel ? places?.get(sel) : compact && hover ? places?.get(hover) : null
  // The selected country's reports: the sample's articles and any the follow-up search found, by outlet.
  const reports = useMemo(() => {
    if (!activePlace || !articles) return []
    return activePlace.outlets.map((o) => ({
      o,
      items: [
        ...articles.filter((a) => a.outlet_id === o.id).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
          .map((a) => ({ url: a.url, title: lang === 'en' && a.title_en ? a.title_en : a.title, en: lang === 'en' && !!a.title_en, when: a.published_at, found: false })),
        ...found.filter((f) => f.outlet_id === o.id).map((f) => ({ url: f.url, title: f.title, en: false, when: '', found: true })),
      ],
    }))
  }, [activePlace, articles, found, lang])
  const camps = coverageEntries(coverage)
  // Camps the sample missed but the follow-up search found, with how many articles it found.
  const extra = [...found.reduce((m, f) => (coverage[f.camp] ? m : m.set(f.camp, (m.get(f.camp) || 0) + 1)), new Map<string, number>())]
  const label = (p: Place) =>
    `${nameOf(p)}: ${tn('articles', p.total)}, ${list(p.outlets.map((o) => names.outlet(o.id)))}${p.found ? ` (${t('foundLater')})` : ''}`
  const toggle = (iso: string) => setSel((s) => (s === iso ? null : iso))

  return (
    <figure className={`wmap fbub${compact ? ' compact' : ''}`}>
      <div className={`fb-stage${side ? ' side' : ''}`} dir="ltr" ref={stage}>
        <div className="fb-chart" role="group" aria-label={t('mapLabel')} style={{ width: D, height: D }} onPointerLeave={() => setHover(null)} onClick={(e) => e.target === e.currentTarget && setSel(null)}>
          {!places && <div className="fb-wait" aria-hidden="true" />}
          {clusters.length > 1 && clusters.map((c) => (
            <span key={c.camp} className="fb-cluster" aria-hidden="true" style={{ left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2, background: `${campColor(c.camp)}1c` }} />
          ))}
          {bubbles.map((b, i) => {
            const p = places!.get(b.iso)!
            const on = active === b.iso
            const big = !compact && b.r >= 40
            return (
              <button
                key={b.iso}
                type="button"
                className={`fb${on ? ' on' : ''}${active && !on ? ' dim' : ''}`}
                style={{ left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2, background: ring(p.camps), animationDelay: `${i * 40}ms` }}
                aria-pressed={sel === b.iso}
                aria-label={label(p)}
                title={`${nameOf(p)} · ${tn('articles', p.total)}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(b.iso)}
                onFocus={() => setHover(b.iso)}
                onBlur={() => setHover(null)}
                onClick={() => toggle(b.iso)}
                onKeyDown={(e) => e.key === 'Escape' && setSel(null)}
              >
                <span className="fb-flag"><Flag a2={p.a2} /></span>
                {big ? (
                  <span className="fb-lab" style={{ fontSize: Math.min(15, Math.max(11, b.r * 0.2)) }}>
                    <span className="fb-lab-name">{nameOf(p)}</span>
                    <span className="fb-lab-n">{p.total}</span>
                  </span>
                ) : b.r >= 12 ? (
                  <span className="fb-n" style={{ fontSize: Math.max(10, Math.min(14, b.r * 0.36)) }}>{p.total}</span>
                ) : null}
                {p.found > 0 && <span className="fb-found"><FoundIcon size={11} /></span>}
              </button>
            )
          })}
          {hoverPlace && hoverBubble && (
            <div
              className={`fb-tip${hoverBubble.y - hoverBubble.r < 150 ? ' below' : ''}`}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              aria-hidden="true"
              style={{ left: Math.min(Math.max(hoverBubble.x, 110), Math.max(110, D - 110)), top: hoverBubble.y - hoverBubble.r < 150 ? hoverBubble.y + hoverBubble.r + 8 : hoverBubble.y - hoverBubble.r - 8 }}
            >
              <p className="fb-tip-h">
                <span className="fb-mini"><Flag a2={hoverPlace.a2} /></span>
                <b>{nameOf(hoverPlace)}</b>
                <span className="muted">{tn('articles', hoverPlace.total)}</span>
              </p>
              <ul>
                {hoverPlace.outlets.map((o) => (
                  <li key={o.id}>
                    <OutletLogo id={o.id} size={18} />
                    <span className="fb-tip-name">{names.outlet(o.id)}</span>
                    <span className="dot" style={{ background: campColor(o.camp) }} />
                    <span className="fb-tip-n">{o.n + o.found}</span>
                  </li>
                ))}
              </ul>
              {!compact && <p className="fb-tip-more">{t('mapClickReports')}</p>}
            </div>
          )}
        </div>
        {!compact && (
          <div className="fb-key" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <p className="fb-key-h">{t('campsKey')}</p>
            <ul>
              {[...camps, ...extra].map(([c, n]) => (
                <li key={c}>
                  <span className="fb-key-sw" style={{ background: campColor(c) }} aria-hidden="true" />
                  <span className="fb-key-name">{names.camp(c)}</span>
                  <span className="fb-key-n">{n}</span>
                  {extra.some(([x]) => x === c) && <><FoundIcon /><span className="sr-only">{t('foundLater')}</span></>}
                </li>
              ))}
            </ul>
          </div>
        )}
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
            {!compact ? (
              <div className="fb-reports">
                {reports.map(({ o, items }) => (
                  <div key={o.id} className="fb-rep">
                    <p className="fb-rep-h">
                      <OutletLogo id={o.id} size={20} />
                      <a href={href.outlet(o.id)} className="wmap-o-name">{names.outlet(o.id)}</a>
                      <span className="wmap-o-camp"><span className="dot" style={{ background: campColor(o.camp) }} aria-hidden="true" />{names.camp(o.camp)}</span>
                    </p>
                    <ul>
                      {items.map((r, i) => (
                        <li key={`${r.url}-${i}`}>
                          <a href={r.url} target="_blank" rel="noopener noreferrer" {...(r.en ? { lang: 'en', dir: 'ltr' } : { lang: 'ar', dir: 'rtl' })}>{r.title}</a>
                          <span className="small muted">
                            {r.when && timeAgo(r.when, lang)}
                            {r.found && <span className="wmap-o-found"><FoundIcon /> {t('foundLater')}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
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
            )}
            {!compact && (
              <p className="small muted">{t(activePlace.basis.has('base') && !activePlace.basis.has('backer') ? 'mapBasisBase' : activePlace.basis.has('base') ? 'mapBasisMixed' : 'mapBasisBacker')}</p>
            )}
          </div>
        ) : (
          <>
            {legend && compact && <ul className="wmap-legend">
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
