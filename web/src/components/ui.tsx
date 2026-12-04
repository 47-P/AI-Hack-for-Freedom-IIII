import { useEffect, useState, type ReactNode } from 'react'
import { campColor, emotionBand, emotionColor } from '../camps'
import { timeAgo, useI18n, type Lang } from '../i18n'
import { useNames } from '../meta'
import { href } from '../router'
import { shareLink, shareOrCopy } from '../share'
import { prefs, usePrefs } from '../store'
import type { StorySummary } from '../types'
import { StoryArt } from './art'
import { BriefingBadge } from './briefing'

type Rec = Record<string, unknown>

/** The story's tags in the reader's language, paired with the English tag (the stable key). */
export function storyTags(s: StorySummary, lang: Lang): { key: string; label: string }[] {
  const ar = s.tags_ar || []
  return s.tags.map((key, i) => ({ key, label: lang === 'ar' && ar[i] ? ar[i] : key }))
}

export function CampDot({ id, size = 10, faded = false }: { id: string; size?: number; faded?: boolean }) {
  return (
    <span
      className="dot"
      aria-hidden="true"
      style={{ background: campColor(id), width: size, height: size, opacity: faded ? 0.45 : 1 }}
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

export function CoverageBar({ coverage, height = 8 }: { coverage: Record<string, number>; height?: number }) {
  const { t, list } = useI18n()
  const names = useNames()
  const entries = coverageEntries(coverage)
  const label = `${t('coverageLabel')}: ${list(entries.map(([c, n]) => `${names.camp(c)} ${n}`))}`
  return (
    <div className="covbar" role="img" aria-label={label} style={{ height }}>
      {entries.map(([c, n]) => (
        <span key={c} title={`${names.camp(c)}: ${n}`} style={{ flex: n, background: campColor(c), borderRadius: height / 2 }} />
      ))}
    </div>
  )
}

export function CoverageLegend({ coverage, missing }: { coverage: Record<string, number>; missing?: string[] }) {
  const { t, list } = useI18n()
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
          {t('notCovered')}: {list(missing.map(names.camp))}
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
      {t(band)}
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

/** Magnifier with a tick: something the follow-up search found, outside the regular sample. */
export function FoundIcon({ size = 12 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="found-icon">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2M8.5 11l1.8 1.8 3.4-3.6" />
    </svg>
  )
}

/** Two overlapping circles, one hollow: the blindspot mark. */
export function BlindIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size * 1.6} height={size} viewBox="0 0 26 16" className="blind-icon">
      <circle cx="8" cy="8" r="6.5" fill="currentColor" />
      <circle cx="18" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

/**
 * Short label for a story's blindspot, built from its camps (the pipeline's longer note shows on the story page).
 * Only "covered almost only by" gets a tag; we never tag a camp for not covering a story, so that returns ''.
 */
export function useBlindLabel() {
  const { t, list } = useI18n()
  const names = useNames()
  return (s: StorySummary) => {
    if (s.blindspot?.kind !== 'only') return ''
    return t('onlyCoveredBy', { c: list(s.blindspot.camps.map(names.camp)) })
  }
}

export function BlindspotBadge({ story }: { story: StorySummary }) {
  const label = useBlindLabel()(story)
  if (!label) return null
  return (
    <span className="card-label">
      <BlindIcon size={12} />
      {label}
    </span>
  )
}

export function SaveButton({ id }: { id: string }) {
  const { t } = useI18n()
  const p = usePrefs()
  const on = p.saved.includes(id)
  return (
    <button
      type="button"
      className={`icon-ghost${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={on ? t('unsave') : t('save')}
      title={on ? t('unsave') : t('save')}
      onClick={() => prefs.toggleSaved(id)}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M6 3h12v18l-6-4-6 4z" />
      </svg>
    </button>
  )
}

/** Share a story: the phone's share sheet, or a copied link on a computer. The link shows the story's own preview. */
export function ShareButton({ story }: { story: StorySummary }) {
  const { t, lang, pick } = useI18n()
  const [msg, setMsg] = useState('')
  const go = async () => {
    const headline = pick(story as unknown as Record<string, unknown>, 'headline')
    const r = await shareOrCopy({
      url: shareLink.story(story.id, lang),
      title: headline,
      text: t('shareStoryText', { h: headline }),
    })
    if (r === 'copied') {
      setMsg(t('linkCopied'))
      setTimeout(() => setMsg(''), 1800)
    }
  }
  return (
    <button type="button" className="icon-ghost share-btn" onClick={go} aria-label={t('shareStory')} title={t('shareStory')}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" /></svg>
      {msg && <span className="share-msg" role="status">{msg}</span>}
    </button>
  )
}

export function StoryCard({ story, label }: { story: StorySummary; label?: ReactNode }) {
  const { tn, pick, lang } = useI18n()
  return (
    <article className="card story-card">
      <div className="row wrap gap6 center sc-badges">
        {label ?? <BlindspotBadge story={story} />}
        <BriefingBadge id={story.id} />
      </div>
      <div className="sc-top">
        <h3 className="story-title">
          <a href={href.story(story.id)} className="stretched">{pick(story as unknown as Rec, 'headline')}</a>
        </h3>
        <StoryArt story={story} className="thumb sm" watermark={false} />
      </div>
      <CoverageBar coverage={story.coverage} />
      <div className="card-meta">
        <span>{timeAgo(story.last_updated, lang)}</span>
        <span aria-hidden="true">•</span>
        <span>{tn('sourcesP', story.outlet_count)}</span>
        <span aria-hidden="true">•</span>
        <EmotionDots value={story.emotion_avg} />
        <span className="push" />
        <SaveButton id={story.id} />
      </div>
    </article>
  )
}

/**
 * A titled card. With `collapsible` the title becomes a button that opens and closes the body;
 * the one-line description stays visible either way, so a closed section still says what is inside.
 */
export function Section({
  id, title, sub, tone, collapsible = false, defaultOpen = true, children,
}: { id: string; title: ReactNode; sub?: string; tone?: 'agree' | 'warn'; collapsible?: boolean; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  const shut = collapsible && !open
  return (
    <section className={`card section${tone ? ` tone-${tone}` : ''}${collapsible ? ' collapsible' : ''}${shut ? ' shut' : ''}`} aria-labelledby={id}>
      {collapsible ? (
        <h2 className="h2">
          <button type="button" id={id} className="sec-toggle" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((o) => !o)}>
            <span className="sec-title">{title}</span>
            <svg className="sec-chev" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </h2>
      ) : (
        <h2 id={id} className="h2">{title}</h2>
      )}
      {sub && <p className="sub">{sub}</p>}
      {collapsible ? <div id={`${id}-body`} className="sec-body" hidden={!open}>{children}</div> : children}
    </section>
  )
}

/** Opens a report widget from elsewhere on the page (the numbers strip), then scrolls to it. */
export function openWidget(id: string) {
  window.dispatchEvent(new CustomEvent('wg-open', { detail: id }))
  requestAnimationFrame(() => document.getElementById(`w-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

/**
 * A card for the story report. Closed by default: a tile with its icon, title and a count; tapping it opens the
 * content across the full width of the report. The explanation sits behind an info button once it is open.
 */
export function Widget({
  id, title, icon, info, count, tone, className = '', defaultOpen = false, children,
}: { id: string; title: ReactNode; icon?: ReactNode; info?: string; count?: number; tone?: 'agree' | 'warn'; className?: string; defaultOpen?: boolean; children: ReactNode }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(defaultOpen)
  const [why, setWhy] = useState(false)
  useEffect(() => {
    const on = (e: Event) => (e as CustomEvent<string>).detail === id && setOpen(true)
    window.addEventListener('wg-open', on)
    return () => window.removeEventListener('wg-open', on)
  }, [id])
  return (
    <section id={`w-${id}`} className={`card wg${open ? ' open' : ''}${tone ? ` tone-${tone}` : ''} ${className}`} aria-labelledby={id}>
      <header className="wg-head">
        <h2 className="wg-title">
          <button type="button" id={id} className="wg-toggle" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((o) => !o)}>
            {icon && <span className="wg-icon" aria-hidden="true">{icon}</span>}
            <span className="wg-name">{title}</span>
            {count !== undefined && <span className="wg-count">{count}</span>}
            <svg className="wg-chev" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </h2>
        {open && info && (
          <button type="button" className={`wg-info${why ? ' on' : ''}`} aria-expanded={why} aria-controls={`${id}-why`} onClick={() => setWhy((w) => !w)} aria-label={t('aboutWidget')} title={t('aboutWidget')}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><path d="M12 7.5h.01" /></svg>
          </button>
        )}
      </header>
      <div id={`${id}-body`} className="wg-body" hidden={!open}>
        {info && why && <p id={`${id}-why`} className="wg-why">{info}</p>}
        {open && children}
      </div>
    </section>
  )
}

/** Shows the first `limit` items of a list, with a button for the rest. */
export function useMore<T>(items: T[], limit: number) {
  const { t } = useI18n()
  const [all, setAll] = useState(false)
  const extra = items.length - limit
  const shown = all || extra <= 0 ? items : items.slice(0, limit)
  const button = extra > 0 ? (
    <button type="button" className="wg-more" aria-expanded={all} onClick={() => setAll((a) => !a)}>
      {all ? t('showLess') : t('showAllN', { n: items.length })}
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ rotate: all ? '180deg' : undefined }}><path d="M6 9l6 6 6-6" /></svg>
    </button>
  ) : null
  return { shown, button, all: all || extra <= 0 }
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="page-title">
      <h1 className="display">{children}</h1>
      {sub && <p className="lead muted">{sub}</p>}
    </header>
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

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

/** A phrase that explains itself on hover and on tap (for touch screens). */
export function Loaded({ text, en, why }: { text: string; en?: string; why: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="loaded-wrap">
      <button type="button" className="loaded" title={why} aria-expanded={open} onClick={() => setOpen(!open)}>
        <bdi lang="ar" dir="rtl">«{text}»</bdi>
        {en && <span> ({en})</span>}
      </button>
      {open && why && <span className="loaded-why">{why}</span>}
    </span>
  )
}

/** Segmented control used for filters. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
