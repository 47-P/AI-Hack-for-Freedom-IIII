import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { campColor, emotionColor } from '../camps'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import type { Article, DisputedClaim, StoryDetail } from '../types'
import { OutletLogo } from './outletLogo'
import { CampDot, EmotionChip, Loaded, coverageEntries } from './ui'

type Rec = Record<string, unknown>

/* ---------- Who covered it: donut chart ---------- */

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)].map((v) => v.toFixed(2)).join(' ')
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`
}

/** An arc at radius r from angle a0 to a1 (0 = top, clockwise), used as a path for curved text. */
function textArc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)].map((v) => v.toFixed(2)).join(' ')
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0
  return `M ${p(a0)} A ${r} ${r} 0 ${large} ${a1 > a0 ? 1 : 0} ${p(a1)}`
}

export function CoveragePie({ coverage, missing }: { coverage: Record<string, number>; missing: string[] }) {
  const { t, tn, list, lang } = useI18n()
  const names = useNames()
  const [hot, setHot] = useState<string | null>(null)
  const [widths, setWidths] = useState<Record<string, number>>({})
  const measure = useRef<SVGGElement>(null)
  const uid = useId().replace(/:/g, '')
  const entries = coverageEntries(coverage)
  const total = entries.reduce((n, [, v]) => n + v, 0)
  const pct = (n: number) => Math.round((n / Math.max(total, 1)) * 100)
  const C = 100
  const R1 = 95
  const R0 = 54
  const RM = (R0 + R1) / 2
  const FS = 9.5
  const LH = 12
  const VB = { x: -62, y: -8, w: 324, h: 216 }
  let a = 0
  const slices = entries.map(([c, n]) => {
    const a0 = a
    a += (n / total) * Math.PI * 2
    return { c, n, a0, a1: a }
  })
  const focus = hot ? slices.find((s) => s.c === hot) : null
  const tipText = (c: string, n: number) => `${names.camp(c)}: ${tn('articles', n)} (${pct(n)}%)`

  // Measure each camp name in SVG units, so a label is drawn only where it fits its own slice.
  const labelKey = entries.map(([c]) => c).join('|') + lang
  useLayoutEffect(() => {
    const g = measure.current
    if (!g) return
    const out: Record<string, number> = {}
    g.querySelectorAll('text').forEach((el) => (out[el.dataset.c || ''] = el.getComputedTextLength()))
    setWidths(out)
  }, [labelKey])

  type Slice = (typeof slices)[number]
  // Measured along the lower edge of the text band, with padding at both ends of the slice.
  const fits = (s: Slice) => !!widths[s.c] && widths[s.c] + 6 <= (RM - FS * 0.6) * (s.a1 - s.a0)

  const label = (s: Slice) => {
    if (!widths[s.c]) return null
    if (!fits(s)) return null
    const mid = (s.a0 + s.a1) / 2
    const bottom = mid > Math.PI / 2 && mid < (Math.PI * 3) / 2
    // Upright text: run clockwise on the top half and anticlockwise on the bottom half, with the
    // baseline nudged so the letters sit centred in the ring either way.
    const r = bottom ? RM + FS * 0.35 : RM - FS * 0.35
    const d = bottom ? textArc(C, C, r, s.a1, s.a0) : textArc(C, C, r, s.a0, s.a1)
    const id = `pl-${uid}-${s.c}`
    return (
      <g key={`l-${s.c}`} aria-hidden="true" className="pie-label-g" opacity={hot && hot !== s.c ? 0.3 : 1}>
        <path id={id} d={d} fill="none" />
        <text className="pie-label" style={{ fontSize: FS }}>
          <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
            {names.camp(s.c)}
          </textPath>
        </text>
      </g>
    )
  }

  // Slices too thin for their name get it just outside the ring, joined by a short line,
  // nudged apart vertically so neighbours never overlap.
  const outside = slices.length > 1 && Object.keys(widths).length ? slices.filter((s) => !fits(s)) : []
  const placed = outside.map((s) => {
    const mid = (s.a0 + s.a1) / 2
    const sx = Math.sin(mid)
    const cy = -Math.cos(mid)
    return { s, right: sx >= 0, cap: Math.abs(cy) > 0.75, ax: C + (R1 + 1) * sx, ay: C + (R1 + 1) * cy, y: C + (R1 + 12) * cy, ex: C + (R1 + 12) * sx }
  })
  for (const right of [true, false]) {
    const side = placed.filter((p) => p.right === right).sort((a, b) => a.y - b.y)
    for (let i = 1; i < side.length; i++) side[i].y = Math.max(side[i].y, side[i - 1].y + LH)
    for (let i = side.length - 1; i >= 0; i--) {
      side[i].y = Math.min(side[i].y, VB.y + VB.h - 4 - (side.length - 1 - i) * LH)
      if (i < side.length - 1) side[i].y = Math.min(side[i].y, side[i + 1].y - LH)
    }
  }

  const tipAt = focus
    ? (() => {
        const mid = (focus.a0 + focus.a1) / 2
        return {
          left: `${((C + R1 * Math.sin(mid) - VB.x) / VB.w) * 100}%`,
          top: `${((C - R1 * Math.cos(mid) - VB.y) / VB.h) * 100}%`,
        }
      })()
    : null

  return (
    <div className="pie-wrap">
      <div className="pie-box">
      <svg
        viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
        className="pie"
        role="img"
        aria-label={`${t('coverageLabel')}: ${list(entries.map(([c, n]) => `${names.camp(c)} ${n} (${pct(n)}%)`))}`}
        onMouseLeave={() => setHot(null)}
      >
        <g ref={measure} className="pie-measure" aria-hidden="true">
          {entries.map(([c]) => (
            <text key={c} data-c={c} className="pie-label" style={{ fontSize: FS }}>{names.camp(c)}</text>
          ))}
        </g>
        {slices.length === 1 ? (
          <circle
            cx={C}
            cy={C}
            r={RM}
            fill="none"
            stroke={campColor(slices[0].c)}
            strokeWidth={R1 - R0}
            tabIndex={0}
            onMouseEnter={() => setHot(slices[0].c)}
            onFocus={() => setHot(slices[0].c)}
            onBlur={() => setHot(null)}
          >
            <title>{tipText(slices[0].c, slices[0].n)}</title>
          </circle>
        ) : (
          slices.map((s) => (
            <path
              key={s.c}
              d={arc(C, C, R0, R1, s.a0, s.a1)}
              fill={campColor(s.c)}
              stroke="var(--surface)"
              strokeWidth="2"
              strokeLinejoin="round"
              opacity={hot && hot !== s.c ? 0.3 : 1}
              tabIndex={0}
              aria-label={tipText(s.c, s.n)}
              onMouseEnter={() => setHot(s.c)}
              onFocus={() => setHot(s.c)}
              onBlur={() => setHot(null)}
              onClick={() => setHot(hot === s.c ? null : s.c)}
            >
              <title>{tipText(s.c, s.n)}</title>
            </path>
          ))
        )}
        {slices.length === 1 ? (
          <text className="pie-label" style={{ fontSize: FS }} x={C} y={C - RM + FS * 0.35} textAnchor="middle" aria-hidden="true">
            {names.camp(slices[0].c)}
          </text>
        ) : (
          slices.map(label)
        )}
        {placed.map((p) => {
          // Near the top or bottom the label clears the ring by height alone; at the sides it steps outward.
          const tx = p.cap ? p.ex : p.right ? Math.max(p.ex, C + R1 + 6) : Math.min(p.ex, C - R1 - 6)
          return (
            <g key={`o-${p.s.c}`} aria-hidden="true" className="pie-out" opacity={hot && hot !== p.s.c ? 0.3 : 1}>
              <polyline
                points={`${p.ax},${p.ay} ${p.ex},${p.y} ${tx + (p.right ? 2 : -2)},${p.y}`}
                fill="none"
                stroke={campColor(p.s.c)}
                strokeWidth="1"
              />
              <text x={tx + (p.right ? 5 : -5)} y={p.y} dy="0.35em" textAnchor={p.right ? 'start' : 'end'} className="pie-out-label" style={{ fontSize: FS }}>
                {names.camp(p.s.c)}
              </text>
            </g>
          )
        })}
        <text x={C} y={C - 4} textAnchor="middle" className="pie-big">
          {focus ? `${pct(focus.n)}%` : total}
        </text>
        <text x={C} y={C + 18} textAnchor="middle" className="pie-small">
          {focus ? tn('articles', focus.n) : tn('articles', total).replace(/^\d+\s*/, '')}
        </text>
      </svg>
      {focus && tipAt && (
        <div className="tip pie-tip" style={tipAt} role="status">
          <b>{names.camp(focus.c)}</b>
          <span>{tn('articles', focus.n)} · {pct(focus.n)}%</span>
        </div>
      )}
      </div>
      <ul className="pie-legend">
        {entries.map(([c, n]) => (
          <li
            key={c}
            className={hot && hot !== c ? 'dim' : ''}
            onMouseEnter={() => setHot(c)}
            onMouseLeave={() => setHot(null)}
          >
            <CampDot id={c} size={12} />
            <span className="grow">{names.camp(c)}</span>
            <b>{n}</b>
            <span className="muted pct">{pct(n)}%</span>
          </li>
        ))}
        {missing.length > 0 && (
          <li className="missing">
            <span className="dot hollow" aria-hidden="true" />
            <span className="grow">
              {t('notCovered')}: {list(missing.map(names.camp))}
            </span>
          </li>
        )}
      </ul>
    </div>
  )
}

/* ---------- Agreed facts with key words in bold ---------- */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  const parts = [...new Set(terms.filter((x) => x && x.length > 1))].sort((a, b) => b.length - a.length).map(esc)
  // Numbers (Latin or Arabic-Indic digits), plus the given terms as whole words.
  const alts = ['[0-9٠-٩]+(?:[.,][0-9٠-٩]+)*%?', ...parts]
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${alts.join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0
    if (i > last) out.push(text.slice(last, i))
    out.push(<strong key={i}>{m[0]}</strong>)
    last = i + m[0].length
  }
  out.push(text.slice(last))
  return <>{out}</>
}

/* ---------- Where they differ: asserted vs disputed, camp (outlets) ---------- */

function SideList({ camps, outlets, label }: { camps: string[]; outlets: string[]; label: string }) {
  const { t, lang } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const byCamp = new Map<string, string[]>()
  for (const c of camps) byCamp.set(c, [])
  for (const o of outlets) {
    const c = meta.outlet(o)?.camp || 'unknown'
    byCamp.set(c, [...(byCamp.get(c) || []), o])
  }
  return (
    <div className="side">
      <p className="side-h">{label}</p>
      {byCamp.size === 0 ? (
        <p className="muted small">{t('none')}</p>
      ) : (
        <ul className="side-list">
          {[...byCamp.entries()].map(([c, os]) => (
            <li key={c}>
              <CampDot id={c} />
              <span>
                <b>{names.camp(c)}</b>
                {os.length > 0 && (
                  <span className="muted">
                    {' ('}
                    {os.map((o, i) => (
                      <span key={o}>
                        {i > 0 && (lang === 'ar' ? '، ' : ', ')}
                        <a href={href.outlet(o)}>{names.outlet(o)}</a>
                      </span>
                    ))}
                    {')'}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ClaimCard({ c, n }: { c: DisputedClaim; n: number }) {
  const { t, pick } = useI18n()
  return (
    <article className="claim-card">
      <p className="claim">
        <span className="claim-n" aria-hidden="true">{n}</span>
        {pick(c as unknown as Rec, 'claim')}
      </p>
      <div className="sides">
        <SideList label={t('assertedBy')} camps={c.asserted_by} outlets={c.asserted_by_outlets || []} />
        <SideList label={t('disputedBy')} camps={c.disputed_by} outlets={c.disputed_by_outlets || []} />
      </div>
    </article>
  )
}

/* ---------- Emotional tone by camp, with the reasons ---------- */

export function EmotionByCamp({ s }: { s: StoryDetail }) {
  const { t, tn, lang, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const [open, setOpen] = useState<string | null>(null)
  const campOf = (a: Article) => meta.outlet(a.outlet_id)?.camp || 'unknown'
  const rows = Object.entries(s.emotion_by_camp).sort((a, b) => b[1] - a[1])

  return (
    <div className="emo-list">
      {rows.map(([cid, v]) => {
        const arts = s.articles.filter((a) => campOf(a) === cid).sort((a, b) => b.emotion - a.emotion)
        const words = [...new Set(arts.flatMap((a) => a.loaded_phrases.map((p) => (lang === 'en' && p.text_en ? p.text_en : p.text))))]
        const isOpen = open === cid
        return (
          <div key={cid} className={`emo-item${isOpen ? ' open' : ''}`}>
            <button type="button" className="emo-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : cid)}>
              <span className="emo-name"><CampDot id={cid} />{names.camp(cid)}</span>
              <span className="meter" aria-hidden="true">
                <span style={{ width: `${Math.max(2, Math.min(100, v))}%`, background: emotionColor(v) }} />
              </span>
              <span className="num">{Math.round(v)}</span>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="emo-chev">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {words.length > 0 && (
              <div className="emo-words" aria-label={t('emoKeywords')}>
                {words.slice(0, isOpen ? undefined : 3).map((w) => (
                  <span key={w} className="kw" lang={lang === 'en' ? undefined : 'ar'}>{w}</span>
                ))}
                {!isOpen && words.length > 3 && <span className="muted small">+{words.length - 3}</span>}
              </div>
            )}
            {isOpen && (
              <div className="emo-why">
                <p className="small muted">{t('emoWhy', { a: tn('articles', arts.length) })}</p>
                {arts.map((a, i) => (
                  <div key={`${a.url}-${i}`} className="emo-art">
                    <div className="row wrap gap8 center small">
                      <a href={href.outlet(a.outlet_id)} className="strong row gap6 center"><OutletLogo id={a.outlet_id} size={18} />{names.outlet(a.outlet_id)}</a>
                      <span className="push row gap6 center"><EmotionChip value={a.emotion} /><span className="num">{Math.round(a.emotion)}</span></span>
                    </div>
                    <p className="emo-title" {...(lang === 'en' && a.title_en ? { lang: 'en' } : { lang: 'ar', dir: 'rtl' })}>
                      {lang === 'en' && a.title_en ? a.title_en : a.title}
                    </p>
                    {a.loaded_phrases.length === 0 ? (
                      <p className="small muted">{t('emoNoPhrases')}</p>
                    ) : (
                      <ul className="why-list">
                        {a.loaded_phrases.map((p, j) => (
                          <li key={j}>
                            <Loaded text={p.text} en={lang === 'en' ? p.text_en || undefined : undefined} why="" />
                            <span className="small">{pick(p as unknown as Rec, 'why')}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
