import { useState, type ReactNode } from 'react'
import { loadStories, useLoad } from '../data'
import { campColor } from '../camps'
import { timeAgo, useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href, type Tab } from '../router'
import { usePrefs } from '../store'
import { byCoverage, byLatest, topicLabel, topicsOf } from '../topics'
import type { StorySummary } from '../types'
import { BlindIcon, CampDot, Empty, Status, StoryCard, storyTags, useBlindLabel } from '../components/ui'
import { StoryArt } from '../components/art'
import { BriefingBadge, useBriefings } from '../components/briefing'
import { FollowButton } from './Explore'

type Rec = Record<string, unknown>

export function Briefing({ tab }: { tab: Tab }) {
  const { t, tn, lang } = useI18n()
  const st = useLoad(loadStories, 'stories')
  if (st.status !== 'ready') return <Status kind={st.status} />
  const { stories, generated_at, window_hours } = st.data
  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const title = tab === 'latest' ? t('yourBriefing') : tab === 'blindspots' ? t('blindTitle') : t('tabForYou')

  return (
    <div className="stack gap20">
      <header className="gn-head">
        <h1 className="gn-title">{title}</h1>
        <p className="gn-date">{date}</p>
        <p className="small muted">
          {t('updated')} {timeAgo(generated_at, lang)} · {tn('storiesP', stories.length)} · {tn('lastHours', window_hours)}
        </p>
      </header>

      {tab === 'latest' && <FrontPage stories={stories} pinned={st.data.pinned || []} />}
      {tab === 'blindspots' && <BlindFeed stories={stories} />}
      {tab === 'foryou' && <ForYou stories={stories} />}
    </div>
  )
}

/* ---------- Front page: story clusters in cards, with panels at the side ---------- */

const Chevron = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl"><path d="M9 6l6 6-6 6" /></svg>
)

/** A card with a linked heading, like a newspaper section. */
function Panel({ title, to, id, className = '', children }: { title: ReactNode; to?: string; id: string; className?: string; children: ReactNode }) {
  return (
    <section className={`gn-card ${className}`} aria-labelledby={id}>
      <h2 className="gn-h" id={id}>
        {to ? <a href={to}>{title}<Chevron /></a> : title}
      </h2>
      {children}
    </section>
  )
}

function FrontPage({ stories, pinned }: { stories: StorySummary[]; pinned: StorySummary[] }) {
  const { t, lang } = useI18n()
  const top = [...stories].sort(byCoverage)
  const blinds = stories.filter((s) => s.blindspot).sort(byCoverage).slice(0, 4)
  // Topic cards that do not repeat each other: each needs at least two stories no other card shows.
  const used = new Set<string>()
  const topics: { key: string; label: string; items: StorySummary[] }[] = []
  for (const tp of topicsOf(stories, lang)) {
    if (topics.length === 3) break
    const items = stories.filter((s) => s.tags.includes(tp.key) && !used.has(s.id)).sort(byLatest).slice(0, 3)
    if (items.length < 2) continue
    items.forEach((s) => used.add(s.id))
    topics.push({ key: tp.key, label: tp.label, items })
  }
  const [shown, setShown] = useState(4)
  if (!top.length) return <Empty>{t('noStories')}</Empty>
  return (
    <div className="gn">
      <p className="gn-tagline">{t('heroSub')}</p>
      <div className="gn-grid">
        <Panel title={t('topStories')} to={href.explore} id="top-h" className="gn-main">
          {top.slice(0, shown).map((s) => <Cluster key={s.id} s={s} />)}
          {shown < top.length && (
            <button type="button" className="gn-more gn-more-btn" onClick={() => setShown((n) => n + 4)}>
              {t('moreTopStories')}
            </button>
          )}
        </Panel>

        <div className="gn-side">
          {blinds.length > 0 && (
            <Panel title={t('blindTitle')} to={href.blindspots} id="bl-h">
              <p className="small muted gn-panel-sub">{t('blindShort')}</p>
              <div className="gn-rows">
                {blinds.map((s) => <StoryRow key={s.id} s={s} blind />)}
              </div>
            </Panel>
          )}
          <VideoPanel stories={[...stories, ...pinned]} />
          {stories.length > 0 && (
            <Panel title={t('trending')} to={href.explore} id="tr-h">
              <div className="gn-chips">
                {topicsOf(stories, lang).slice(0, 10).map((x) => (
                  <a key={x.key} href={href.topic(x.key)} className="gn-chip">{x.label} <span className="muted num">{x.count}</span></a>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>

      {topics.length > 0 && (
        <div className="gn-topics">
          {topics.map((tp) => (
            <Panel key={tp.key} title={tp.label} to={href.topic(tp.key)} id={`tp-${tp.key}`}>
              <div className="gn-rows">
                {tp.items.map((s) => <StoryRow key={s.id} s={s} />)}
              </div>
              <FollowButton tag={tp.key} />
            </Panel>
          ))}
        </div>
      )}

      <Panel title={t('allStories')} id="all-h">
        <div className="gn-rows two">
          {[...stories].sort(byLatest).map((s) => <StoryRow key={s.id} s={s} />)}
        </div>
      </Panel>
    </div>
  )
}

/**
 * One story: its photo and headline on one side and, on the other, its row of the coverage matrix:
 * every camp, how many articles each published, and which ones we found nothing from.
 */
function Cluster({ s }: { s: StorySummary }) {
  const { t, tn, lang, pick } = useI18n()
  const blindLabel = useBlindLabel()
  return (
    <article className="gn-cluster">
      <div className="gn-lead">
        <a href={href.story(s.id)} className="gn-lead-img" tabIndex={-1} aria-hidden="true">
          <StoryArt story={s} className="gn-art" watermark={false}>
            <BriefingBadge id={s.id} />
          </StoryArt>
        </a>
        <p className="gn-src">
          <span className="gn-tags">{storyTags(s, lang).slice(0, 2).map((x) => x.label).join(' · ')}</span>
        </p>
        <h3 className="gn-lead-h">
          <a href={href.story(s.id)}>{pick(s as unknown as Rec, 'headline')}</a>
        </h3>
        <p className="gn-meta">
          {timeAgo(s.last_updated, lang)} · {tn('sourcesP', s.outlet_count)}
        </p>
        {s.blindspot && (
          <p className="card-label gn-blind"><BlindIcon size={12} />{blindLabel(s)}</p>
        )}
      </div>

      <CoverageSnapshot s={s} />

      <a className="gn-more" href={href.story(s.id)}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h11M4 12h11M4 18h7M19 8v10" /></svg>
        <span>{t('seeEverySide')}</span>
      </a>
    </article>
  )
}

/** Every camp in the same order for every story, so the gaps line up from one story to the next. */
function CoverageSnapshot({ s }: { s: StorySummary }) {
  const { t, tn } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const camps = [...new Set([...meta.file.camps.map((c) => c.id), ...Object.keys(s.coverage)])]
  return (
    <div className="gn-snap">
      <p className="gn-snap-h">{t('whoCovered')}</p>
      <ul className="gn-snap-list">
        {camps.map((c) => {
          const n = s.coverage[c] || 0
          return (
            <li key={c} className={n ? '' : 'none'}>
              <span className={`cell${n ? '' : ' blank'}`} style={n ? { background: campColor(c) } : undefined} aria-hidden="true">{n || ''}</span>
              <span className="gn-snap-camp">{names.camp(c)}</span>
              <span className="gn-snap-n">{n ? tn('articles', n) : t('notInSampleShort')}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** A compact row: tags, headline and sources on one side, a small picture on the other. */
function StoryRow({ s, blind = false }: { s: StorySummary; blind?: boolean }) {
  const { tn, lang, pick } = useI18n()
  const blindLabel = useBlindLabel()
  return (
    <article className="gn-row">
      <div className="gn-row-text">
        <p className="gn-src"><span className="gn-tags">{storyTags(s, lang).slice(0, 2).map((x) => x.label).join(' · ')}</span></p>
        <h3 className="gn-row-h">
          <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
        </h3>
        {blind && s.blindspot ? (
          <p className="card-label gn-blind"><BlindIcon size={12} />{blindLabel(s)}</p>
        ) : (
          <p className="gn-meta">{timeAgo(s.last_updated, lang)} · {tn('sourcesP', s.outlet_count)}</p>
        )}
      </div>
      <StoryArt story={s} className="gn-thumb" watermark={false} />
    </article>
  )
}

function VideoPanel({ stories }: { stories: StorySummary[] }) {
  const { t, pick } = useI18n()
  const items = useBriefings()
    .map((b) => ({ b, s: stories.find((x) => x.id === b.story_id) }))
    .filter((x): x is { b: (typeof x)['b']; s: StorySummary } => !!x.s)
  if (!items.length) return null
  return (
    <Panel title={t('videoBriefings')} to={href.shorts()} id="vb-h">
      <div className="gn-rows">
        {items.map(({ b, s }) => (
          <article key={b.story_id} className="gn-row">
            <div className="gn-row-text">
              <h3 className="gn-row-h">
                <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
              </h3>
              <p className="gn-meta">{t('watchBriefing')}</p>
            </div>
            <StoryArt story={s} className="gn-thumb" watermark={false}>
              <span className="gn-play" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" /></svg>
              </span>
            </StoryArt>
          </article>
        ))}
      </div>
    </Panel>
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
