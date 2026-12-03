import { useState, type ReactNode } from 'react'
import { campColor, emotionBand, emotionColor } from '../camps'
import { timeAgo, useI18n } from '../i18n'
import { useNames } from '../meta'
import { href } from '../router'
import type { StorySummary } from '../types'

export function CampDot({ id, size = 10, faded = false }: { id: string; size?: number; faded?: boolean }) {
  return (
    <span
      className="dot"
      aria-hidden="true"
      style={{ background: campColor(id), width: size, height: size, opacity: faded ? 0.5 : 1 }}
    />
  )
}

export function CampChip({ id, count, dashed = false }: { id: string; count?: number; dashed?: boolean }) {
  const names = useNames()
  return (
    <span className={`pill${dashed ? ' dashed' : ''}`}>
      <CampDot id={id} faded={dashed} />
      {names.camp(id)}
      {count != null && <b>{count}</b>}
    </span>
  )
}

/** Sorted [campId, count] pairs, biggest first. */
export function coverageEntries(coverage: Record<string, number>): [string, number][] {
  return Object.entries(coverage)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
}

export function CoverageBar({ coverage, height = 10 }: { coverage: Record<string, number>; height?: number }) {
  const { t } = useI18n()
  const names = useNames()
  const entries = coverageEntries(coverage)
  const label = `${t('coverageLabel')}: ${entries.map(([c, n]) => `${names.camp(c)} ${n}`).join('، ')}`
  return (
    <div className="covbar" role="img" aria-label={label} style={{ height, borderRadius: height / 2 }}>
      {entries.map(([c, n]) => (
        <span key={c} title={`${names.camp(c)}: ${n}`} style={{ flex: n, background: campColor(c) }} />
      ))}
    </div>
  )
}

export function CoverageLegend({ coverage, missing }: { coverage: Record<string, number>; missing?: string[] }) {
  const { t } = useI18n()
  const names = useNames()
  return (
    <div className="legend">
      {coverageEntries(coverage).map(([c, n]) => (
        <span key={c} className="legend-item">
          <CampDot id={c} />
          {names.camp(c)} <b>{n}</b>
        </span>
      ))}
      {missing && missing.length > 0 && (
        <span className="legend-item muted">
          <span className="dot hollow" aria-hidden="true" />
          {t('notCovered')}: {missing.map(names.camp).join('، ')}
        </span>
      )}
    </div>
  )
}

export function EmotionDots({ value }: { value: number }) {
  const { t } = useI18n()
  const band = emotionBand(value)
  const lit = band === 'inflammatory' ? 3 : band === 'charged' ? 2 : 1
  const color = emotionColor(value)
  return (
    <span className="emotion" title={`${t('emotion')}: ${Math.round(value)}/100`}>
      <span className="emotion-steps" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} style={{ background: i <= lit ? color : undefined }} />
        ))}
      </span>
      {t('emotion')}: {t(band)}
    </span>
  )
}

export function EmotionChip({ value }: { value: number }) {
  const { t } = useI18n()
  return (
    <span className="emotion-chip" title={`${t('emotion')}: ${Math.round(value)}/100`}>
      <span className="round-dot" style={{ background: emotionColor(value) }} aria-hidden="true" />
      {t(emotionBand(value))}
    </span>
  )
}

export function BlindspotBadge({ story }: { story: StorySummary }) {
  const { t, pick } = useI18n()
  if (!story.blindspot) return null
  const note = pick(story.blindspot as unknown as Record<string, unknown>, 'note')
  return (
    <span className="blind-badge">
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M3 3l18 18" />
        <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7a12 12 0 0 1-3.2 4.2M6.6 6.6C4.4 8 2.8 10.2 2 12c1 2.5 5 7 10 7 1.6 0 3-.4 4.3-1" />
      </svg>
      {t('blindspot')}{note ? `: ${note}` : ''}
    </span>
  )
}

export function StoryCard({ story }: { story: StorySummary }) {
  const { t, tn, pick, lang } = useI18n()
  const names = useNames()
  const camps = Object.values(story.coverage).filter((n) => n > 0).length
  return (
    <article className="card story-card">
      <div className="row wrap gap6">
        {(lang === 'ar' && story.tags_ar?.length ? story.tags_ar : story.tags).slice(0, 3).map((tag) => (
          <span key={tag} className="tag">{tag}</span>
        ))}
        <BlindspotBadge story={story} />
      </div>
      <h2 className="story-title">
        <a href={href.story(story.id)}>{pick(story as unknown as Record<string, unknown>, 'headline')}</a>
      </h2>
      <div className="stack gap8">
        <CoverageBar coverage={story.coverage} />
        <div className="row between small muted wrap gap6">
          <span>
            {tn('articles', story.article_count)} · {tn('outletsN', story.outlet_count)} · {tn('campsN', camps)}
          </span>
          <span>
            {t('missing')}: {story.missing_camps.length ? story.missing_camps.map(names.camp).join('، ') : t('none')}
          </span>
        </div>
      </div>
      <div className="row between small muted card-foot">
        <EmotionDots value={story.emotion_avg} />
        <span>{timeAgo(story.last_updated, lang)}</span>
      </div>
    </article>
  )
}

export function Section({ id, title, sub, tone, children }: { id: string; title: ReactNode; sub?: string; tone?: 'agree' | 'warn'; children: ReactNode }) {
  return (
    <section className={`card section${tone ? ` tone-${tone}` : ''}`} aria-labelledby={id}>
      <h2 id={id} className="h2">{title}</h2>
      {sub && <p className="sub">{sub}</p>}
      {children}
    </section>
  )
}

export function Status({ kind }: { kind: 'loading' | 'error' | 'notfound' }) {
  const { t } = useI18n()
  return (
    <p className="status" role={kind === 'loading' ? 'status' : 'alert'}>
      {t(kind === 'loading' ? 'loading' : kind === 'error' ? 'loadError' : 'notFound')}
    </p>
  )
}

/** A phrase that explains itself on hover and on tap (for touch screens). */
export function Loaded({ text, why }: { text: string; why: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="loaded-wrap">
      <button type="button" className="loaded" title={why} aria-expanded={open} onClick={() => setOpen(!open)}>
        <bdi>{text}</bdi>
      </button>
      {open && why && <span className="loaded-why">{why}</span>}
    </span>
  )
}
