import { useState, type ReactNode } from 'react'
import { loadStories, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useNames } from '../meta'
import { href, type Tab } from '../router'
import { usePrefs } from '../store'
import { byCoverage, byLatest, topicLabel } from '../topics'
import type { StorySummary } from '../types'
import { BlindIcon, CampDot, Empty, Status, StoryCard } from '../components/ui'

type Rec = Record<string, unknown>

export function Briefing({ tab }: { tab: Tab }) {
  const { t, tn, lang } = useI18n()
  const st = useLoad(loadStories, 'stories')
  if (st.status !== 'ready') return <Status kind={st.status} />
  const { stories, generated_at, window_hours } = st.data
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

  const tabs: { id: Tab; label: string; href: string }[] = [
    { id: 'latest', label: t('tabLatest'), href: href.latest },
    { id: 'blindspots', label: t('blindTitle'), href: href.blindspots },
    { id: 'foryou', label: t('tabForYou'), href: href.foryou },
  ]

  return (
    <div className="stack gap20">
      <header className="stack gap4">
        <p className="eyebrow">{date}</p>
        <h1 className="display">{t('briefing')}</h1>
        <p className="small muted">
          {t('updated')} {timeAgo(generated_at, lang)} · {tn('storiesP', stories.length)} · {tn('lastHours', window_hours)}
        </p>
      </header>

      <Digest stories={stories} />

      <nav className="tabs" aria-label={t('briefing')}>
        {tabs.map((x) => (
          <a key={x.id} href={x.href} className={tab === x.id ? 'on' : ''} aria-current={tab === x.id ? 'page' : undefined}>
            {x.label}
          </a>
        ))}
      </nav>

      {tab === 'latest' && <Feed stories={[...stories].sort(byLatest)} />}
      {tab === 'blindspots' && <BlindFeed stories={stories} />}
      {tab === 'foryou' && <ForYou stories={stories} />}
    </div>
  )
}

function Digest({ stories }: { stories: StorySummary[] }) {
  const { t, pick } = useI18n()
  const top = [...stories].sort(byCoverage)
  const main = top.slice(0, 3)
  const also = top.slice(3, 6)
  if (main.length === 0) return null
  return (
    <section className="digest" aria-labelledby="digest-h">
      <div className="row between center">
        <h2 id="digest-h" className="h2">{t('digest')}</h2>
        <span className="tag-chip">{t('digestTag')}</span>
      </div>
      <ol className="digest-list">
        {main.map((s, i) => (
          <li key={s.id}>
            <span className="digest-n" aria-hidden="true">{i + 1}</span>
            <a href={href.story(s.id)}>{pick(s as unknown as Rec, 'headline')}</a>
          </li>
        ))}
      </ol>
      {also.length > 0 && (
        <p className="digest-also">
          <b>{t('alsoToday')}: </b>
          {also.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ' · '}
              <a href={href.story(s.id)}>{pick(s as unknown as Rec, 'headline')}</a>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

function Feed({ stories, label }: { stories: StorySummary[]; label?: (s: StorySummary) => ReactNode }) {
  const { t } = useI18n()
  if (stories.length === 0) return <Empty>{t('noStories')}</Empty>
  return (
    <div className="feed">
      {stories.map((s) => (
        <StoryCard key={s.id} story={s} label={label?.(s)} />
      ))}
    </div>
  )
}

function BlindFeed({ stories }: { stories: StorySummary[] }) {
  const { t } = useI18n()
  const names = useNames()
  const [camp, setCamp] = useState<string | null>(null)
  const items = stories.filter((s) => s.blindspot).sort(byCoverage)
  const camps = [...new Set(items.flatMap((s) => s.blindspot!.camps))]
  const shown = camp ? items.filter((s) => s.blindspot!.camps.includes(camp)) : items
  return (
    <div className="stack gap16">
      <p className="muted">{t('blindIntro')}</p>
      {camps.length > 0 && (
        <div role="group" aria-label={t('filterCamp')} className="pills">
          <button type="button" className={`pill-btn${camp === null ? ' on' : ''}`} aria-pressed={camp === null} onClick={() => setCamp(null)}>
            {t('allCamps')}
          </button>
          {camps.map((c) => (
            <button key={c} type="button" className={`pill-btn${camp === c ? ' on' : ''}`} aria-pressed={camp === c} onClick={() => setCamp(camp === c ? null : c)}>
              <CampDot id={c} />
              {names.camp(c)}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 ? <Empty>{t('noBlind')}</Empty> : <Feed stories={shown} />}
    </div>
  )
}

/** Followed topics first, then stories from the sides this reader opens least. All on the device. */
function ForYou({ stories }: { stories: StorySummary[] }) {
  const { t, lang } = useI18n()
  const p = usePrefs()
  const followed = new Set(p.topics)
  const mine = stories.filter((s) => s.tags.some((x) => followed.has(x))).sort(byLatest)
  const mineIds = new Set(mine.map((s) => s.id))

  // "Your" camps: the ones whose articles this reader has opened most.
  const reads = Object.entries(p.campReads).sort((a, b) => b[1] - a[1])
  const total = reads.reduce((n, [, v]) => n + v, 0)
  const usual = new Set(reads.filter(([, v]) => v / Math.max(total, 1) >= 0.2).slice(0, 3).map(([c]) => c))
  const share = (s: StorySummary) =>
    Object.entries(s.coverage).reduce((n, [c, v]) => n + (usual.has(c) ? v : 0), 0) / Math.max(s.article_count, 1)
  const outside = stories
    .filter((s) => !mineIds.has(s.id))
    .filter((s) => (usual.size ? share(s) < 0.25 : !!s.blindspot))
    .sort(byCoverage)
    .slice(0, 6)

  return (
    <div className="stack gap16">
      <p className="muted">{t('forYouIntro')}</p>
      {mine.length === 0 ? (
        <a className="card hint-card" href={href.explore}>{t('forYouEmpty')}</a>
      ) : (
        <Feed
          stories={mine}
          label={(s) => {
            const k = s.tags.find((x) => followed.has(x))!
            return <span className="card-label topic">{t('matchesTopic', { t: topicLabel(stories, k, lang) })}</span>
          }}
        />
      )}
      {outside.length > 0 && (
        <>
          <h2 className="h2 section-h">{t('outsideBubble')}</h2>
          <Feed
            stories={outside}
            label={() => (
              <span className="card-label">
                <BlindIcon size={12} />
                {t('outsideBubble')}
              </span>
            )}
          />
        </>
      )}
    </div>
  )
}
