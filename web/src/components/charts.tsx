import { useEffect, useRef, useState } from 'react'
import { campColor, emotionBand, emotionColor } from '../camps'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import type { Article, StorySummary } from '../types'
import { CampDot } from './ui'
import { rgba } from './art'

type Rec = Record<string, unknown>

/* ---------- Animated headline numbers ---------- */

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(target)
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function Stat({ n, label, suffix = '' }: { n: number; label: string; suffix?: string }) {
  const v = useCountUp(n)
  return (
    <div className="stat">
      <b>{v}{suffix}</b>
      <span>{label}</span>
    </div>
  )
}

export function StatsRibbon({ stories }: { stories: StorySummary[] }) {
  const { t } = useI18n()
  const meta = useMeta()
  const articles = stories.reduce((n, s) => n + s.article_count, 0)
  const blind = stories.filter((s) => s.blindspot).length
  const avg = stories.length ? Math.round(stories.reduce((n, s) => n + s.emotion_avg, 0) / stories.length) : 0
  return (
    <div className="stats">
      <Stat n={stories.length} label={t('statStories')} />
      <Stat n={articles} label={t('statArticles')} />
      <Stat n={meta.file.outlets.length} label={t('statOutlets')} />
      <Stat n={blind} label={t('blindTitle')} />
      <Stat n={avg} label={t('statTone')} suffix="/100" />
    </div>
  )
}

/* ---------- Who covered what: stories x camps ---------- */

export function CoverageMatrix({ stories }: { stories: StorySummary[] }) {
  const { t, pick, tn } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const rows = stories.slice(0, 12)
  const totals = new Map<string, number>()
  for (const s of stories) for (const [c, n] of Object.entries(s.coverage)) totals.set(c, (totals.get(c) || 0) + n)
  const camps = [...new Set([...meta.file.camps.map((c) => c.id), ...totals.keys()])].sort((a, b) => (totals.get(b) || 0) - (totals.get(a) || 0))
  const max = Math.max(1, ...rows.flatMap((s) => Object.values(s.coverage)))
  return (
    <div className="matrix-scroll">
      <div className="matrix" style={{ gridTemplateColumns: `minmax(220px, 460px) repeat(${camps.length}, 30px)` }} role="table" aria-label={t('matrixTitle')}>
        <div role="row" className="matrix-row head">
          <span role="columnheader" />
          {camps.map((c) => (
            <span key={c} role="columnheader" className="matrix-camp" title={names.camp(c)}>
              <span className="matrix-camp-name">{names.camp(c)}</span>
              <CampDot id={c} />
            </span>
          ))}
        </div>
        {rows.map((s) => (
          <div role="row" key={s.id} className="matrix-row">
            <a role="rowheader" href={href.story(s.id)} className="matrix-title" title={pick(s as unknown as Rec, 'headline')}>
              {pick(s as unknown as Rec, 'headline')}
            </a>
            {camps.map((c) => {
              const n = s.coverage[c] || 0
              const label = `${names.camp(c)}: ${n ? tn('articles', n) : t('notCovered')}`
              return (
                <span
                  key={c}
                  role="cell"
                  className={`cell${n ? '' : ' empty'}`}
                  title={label}
                  aria-label={label}
                  style={n ? { background: rgba(campColor(c), 0.35 + 0.65 * (n / max)) } : undefined}
                >
                  {n || ''}
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Where the heat is: breadth x emotion ---------- */

export function EmotionScatter({ stories }: { stories: StorySummary[] }) {
  const { t, pick, tn } = useI18n()
  const [hot, setHot] = useState<StorySummary | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const W = 640
  const H = 320
  const m = { l: 44, r: 16, t: 16, b: 44 }
  const maxX = Math.max(4, ...stories.map((s) => Object.keys(s.coverage).filter((c) => s.coverage[c] > 0).length))
  const x = (v: number) => m.l + ((v - 0.5) / maxX) * (W - m.l - m.r)
  const y = (v: number) => H - m.b - (v / 100) * (H - m.t - m.b)
  const pts = stories
    .map((s) => ({ s, cx: x(Object.keys(s.coverage).filter((c) => s.coverage[c] > 0).length), cy: y(s.emotion_avg), r: 6 + 3.2 * Math.sqrt(s.article_count) }))
    .sort((a, b) => b.r - a.r)
  const hp = hot ? pts.find((p) => p.s.id === hot.id) : null
  return (
    <div className="scatter" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} direction="ltr" role="img" aria-label={t('scatterTitle')}>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} className="grid" />
            <text x={m.l - 8} y={y(v) + 4} textAnchor="end" className="tick">{v}</text>
          </g>
        ))}
        {Array.from({ length: maxX }, (_, i) => i + 1).map((v) => (
          <text key={v} x={x(v)} y={H - m.b + 18} textAnchor="middle" className="tick">{v}</text>
        ))}
        <text x={(W + m.l) / 2} y={H - 6} textAnchor="middle" className="axis">{t('scatterX')}</text>
        <text transform={`translate(12 ${(H - m.b + m.t) / 2}) rotate(-90)`} textAnchor="middle" className="axis">{t('emotion')}</text>
        {pts.map(({ s, cx, cy, r }) => (
          <a key={s.id} href={href.story(s.id)} aria-label={pick(s as unknown as Rec, 'headline')}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill={emotionColor(s.emotion_avg)}
              fillOpacity={hot && hot.id !== s.id ? 0.25 : 0.8}
              stroke="var(--surface)"
              strokeWidth="2"
              onMouseEnter={() => setHot(s)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(s)}
              onBlur={() => setHot(null)}
            />
          </a>
        ))}
      </svg>
      {hp && (
        <div className="tip" style={{ left: `${(hp.cx / W) * 100}%`, top: `${(hp.cy / H) * 100}%` }}>
          <b>{pick(hp.s as unknown as Rec, 'headline')}</b>
          <span>
            {t(emotionBand(hp.s.emotion_avg))} · {Math.round(hp.s.emotion_avg)}/100 · {tn('articles', hp.s.article_count)}
          </span>
        </div>
      )}
      <div className="scatter-key small muted">
        {(['calm', 'charged', 'inflammatory'] as const).map((b, i) => (
          <span key={b}><i style={{ background: emotionColor([20, 50, 80][i]) }} />{t(b)}</span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Who's talking most ---------- */

export function CampVolume({ stories }: { stories: StorySummary[] }) {
  const { t, tn } = useI18n()
  const names = useNames()
  const totals = new Map<string, { n: number; s: number }>()
  for (const st of stories)
    for (const [c, n] of Object.entries(st.coverage)) {
      if (!n) continue
      const cur = totals.get(c) || { n: 0, s: 0 }
      totals.set(c, { n: cur.n + n, s: cur.s + 1 })
    }
  const rows = [...totals.entries()].sort((a, b) => b[1].n - a[1].n)
  const max = Math.max(1, ...rows.map(([, v]) => v.n))
  return (
    <ul className="volume">
      {rows.map(([c, v]) => (
        <li key={c}>
          <span className="vol-name"><CampDot id={c} />{names.camp(c)}</span>
          <span className="vol-track" title={tn('articles', v.n)}>
            <span style={{ width: `${(v.n / max) * 100}%`, background: campColor(c) }} />
          </span>
          <b className="vol-n">{v.n}</b>
          <span className="vol-s small muted">{t('coveredOf', { a: v.s, b: stories.length })}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Story page: who reported when ---------- */

export function ReportTimeline({ articles }: { articles: Article[] }) {
  const { lang } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const dated = articles.filter((a) => a.published_at && !isNaN(Date.parse(a.published_at)))
  if (dated.length < 2) return null
  const times = dated.map((a) => Date.parse(a.published_at))
  const t0 = Math.min(...times)
  const t1 = Math.max(...times)
  const span = Math.max(1, t1 - t0)
  const campOf = (a: Article) => meta.outlet(a.outlet_id)?.camp || 'unknown'
  const camps = [...new Set(dated.map(campOf))].sort((a, b) => {
    const fa = Math.min(...dated.filter((x) => campOf(x) === a).map((x) => Date.parse(x.published_at)))
    const fb = Math.min(...dated.filter((x) => campOf(x) === b).map((x) => Date.parse(x.published_at)))
    return fa - fb
  })
  const fmt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
  return (
    <div className="timeline">
      {camps.map((c) => (
        <div key={c} className="tl-row">
          <span className="tl-name"><CampDot id={c} />{names.camp(c)}</span>
          <span className="tl-track">
            {dated
              .filter((a) => campOf(a) === c)
              .map((a, i) => (
                <a
                  key={i}
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tl-dot"
                  style={{ insetInlineStart: `${((Date.parse(a.published_at) - t0) / span) * 100}%`, background: campColor(c) }}
                  title={`${names.outlet(a.outlet_id)} · ${fmt.format(new Date(a.published_at))}`}
                  aria-label={`${names.outlet(a.outlet_id)} · ${fmt.format(new Date(a.published_at))}`}
                />
              ))}
          </span>
        </div>
      ))}
      <div className="tl-axis small muted">
        <span>{fmt.format(new Date(t0))}</span>
        <span>{fmt.format(new Date(t1))}</span>
      </div>
    </div>
  )
}

