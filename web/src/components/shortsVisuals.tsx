import { useState } from 'react'
import { campColor } from '../camps'
import { useI18n, type StrKey } from '../i18n'
import { useNames } from '../meta'
import type { StoryDetail, VisualImage } from '../types'
import { PhotoCredit } from './art'
import { CampDot } from './ui'

type Rec = Record<string, unknown>

/** Camps in the order the story's photos were analysed, each with its line and its images. */
export function visualGroups(s: StoryDetail) {
  const v = s.visuals
  if (!v) return []
  const images = (v.images || []).filter((i) => i.url)
  const order: string[] = []
  for (const b of v.by_camp || []) if (!order.includes(b.camp)) order.push(b.camp)
  for (const i of images) if (!order.includes(i.camp)) order.push(i.camp)
  return order.map((camp) => ({
    camp,
    line: (v.by_camp || []).find((b) => b.camp === camp),
    images: images.filter((i) => i.camp === camp),
  }))
}

export function hasVisuals(s: StoryDetail) {
  return visualGroups(s).some((g) => g.images.length || g.line)
}

const monthLabel = (m: string, lang: string) => {
  const d = new Date(`${m}-01T00:00:00Z`)
  return isNaN(d.getTime()) ? m : new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d)
}

/**
 * One photo. Graphic photos (dead or injured people, blood) are blurred. In a Shorts detail view the reader may
 * choose to reveal one; on the swipe cards they stay blurred, because the feed autoplays past readers who did not ask.
 */
export function VisualThumb({ img, mode, detail = false }: { img: VisualImage; mode: 'page' | 'feed'; detail?: boolean }) {
  const { t, lang, pick } = useI18n()
  const [shown, setShown] = useState(false)
  const [broken, setBroken] = useState(false)
  const hidden = !!img.graphic && !(mode === 'page' && shown)
  if (broken) return null
  const desc = pick(img as unknown as Rec, 'description')
  return (
    <figure className={`vt${hidden ? ' is-hidden' : ''}${detail ? ' detail' : ''}`}>
      <div className="vt-img">
        <img
          src={img.url}
          alt={hidden ? t('graphicHidden') : desc}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
        {hidden &&
          (mode === 'page' ? (
            <button type="button" className="vt-veil" onClick={() => setShown(true)}>
              <EyeIcon />
              {t('graphicTap')}
            </button>
          ) : (
            <span className="vt-veil">
              <EyeIcon />
              {t('graphicHidden')}
            </span>
          ))}
        {img.article_url && !hidden && <PhotoCredit outlet={img.outlet_id} url={img.article_url} />}
      </div>
      {detail && (
        <figcaption className="vt-cap">
          <div className="row wrap gap6">
            {(img.depicts || []).map((d) => (
              <span key={d} className="vt-tag">{t(`depicts_${d}` as StrKey)}</span>
            ))}
            {img.older_photo?.month && <span className="vt-flag">{t('olderPhoto', { m: monthLabel(img.older_photo.month, lang) })}</span>}
            {img.matches_story === 'no' && <span className="vt-flag">{t('notThisEvent')}</span>}
            {img.matches_story === 'unclear' && <span className="vt-flag soft">{t('unclearEvent')}</span>}
          </div>
          {desc && <p className="vt-desc">{desc}</p>}
          {pick(img as unknown as Rec, 'emphasis') && (
            <p className="vt-effect"><span className="muted">{t('effect')}:</span> {pick(img as unknown as Rec, 'emphasis')}</p>
          )}
        </figcaption>
      )}
    </figure>
  )
}

const EyeIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2-2.5 3.2M6.2 7.6C4.5 8.8 3.1 10.6 2.5 12c1 1.8 4.5 6 9.5 6 1.6 0 3-.4 4.3-1" />
  </svg>
)

/** Shorts detail view: the full section, grouped by camp. */
export function WhatTheyShow({ s }: { s: StoryDetail }) {
  const { pick } = useI18n()
  const names = useNames()
  const groups = visualGroups(s)
  const summary = s.visuals ? pick(s.visuals as unknown as Rec, 'summary') : ''
  return (
    <div className="stack gap16">
      {summary && <p className="vis-summary">{summary}</p>}
      {groups.map((g) => (
        <div key={g.camp} className="vis-camp" style={{ borderInlineStartColor: campColor(g.camp) }}>
          <h3 className="h3 row gap8 center"><CampDot id={g.camp} />{names.camp(g.camp)}</h3>
          {g.line && pick(g.line as unknown as Rec, 'line') && <p className="vis-line">{pick(g.line as unknown as Rec, 'line')}</p>}
          {g.images.length > 0 && (
            <div className="vis-grid">
              {g.images.map((img, i) => (
                <VisualThumb key={`${img.url}-${i}`} img={img} mode="page" detail />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/** Feed card: one strip per camp, photos only, graphic ones always veiled. */
export function VisualStrips({ s }: { s: StoryDetail }) {
  const { pick } = useI18n()
  const names = useNames()
  const groups = visualGroups(s).slice(0, 4)
  const summary = s.visuals ? pick(s.visuals as unknown as Rec, 'summary') : ''
  return (
    <div className="stack gap12">
      {summary && <p className="fc-lead">{summary}</p>}
      {groups.map((g) => (
        <div key={g.camp} className="vstrip">
          <p className="vstrip-h">
            <CampDot id={g.camp} />
            <b>{names.camp(g.camp)}</b>
            {g.line && <span className="muted">{pick(g.line as unknown as Rec, 'line')}</span>}
          </p>
          {g.images.length > 0 && (
            <div className="vstrip-row">
              {g.images.slice(0, 4).map((img, i) => (
                <VisualThumb key={`${img.url}-${i}`} img={img} mode="feed" />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
