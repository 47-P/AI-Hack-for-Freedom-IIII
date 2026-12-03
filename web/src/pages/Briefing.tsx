import { useState, type ReactNode } from 'react'
import { campColor } from '../camps'
import { loadStories, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useNames } from '../meta'
import { href, type Tab } from '../router'
import { usePrefs } from '../store'
import { byCoverage, byLatest, topicLabel, topicsOf } from '../topics'
import type { StorySummary } from '../types'
import { BlindIcon, CampDot, CoverageBar, Empty, Status, StoryCard, coverageEntries, storyTags, useBlindLabel } from '../components/ui'
import { StoryArt, coverageGradient } from '../components/art'
import { CampVolume, CoverageMatrix, EmotionScatter, StatsRibbon } from '../components/charts'
import { FollowButton } from './Explore'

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
    <div className="stack gap24">
      <header className="stack gap4">
        <p className="eyebrow">{date}</p>
        <h1 className="display">{t('briefing')}</h1>
        <p className="small muted">
          {t('updated')} {timeAgo(generated_at, lang)} · {tn('storiesP', stories.length)} · {tn('lastHours', window_hours)}
        </p>
      </header>

      <nav className="tabs" aria-label={t('briefing')}>
        {tabs.map((x) => (
          <a key={x.id} href={x.href} className={tab === x.id ? 'on' : ''} aria-current={tab === x.id ? 'page' : undefined}>
            {x.label}
          </a>
        ))}
      </nav>

      {tab === 'latest' && <FrontPage stories={stories} hours={window_hours} />}
      {tab === 'blindspots' && <BlindFeed stories={stories} />}
      {tab === 'foryou' && <ForYou stories={stories} />}
    </div>
  )
}

/* ---------- Front page ---------- */

function FrontPage({ stories, hours }: { stories: StorySummary[]; hours: number }) {
  const { t, lang } = useI18n()
  const top = [...stories].sort(byCoverage)
  const lead = top[0]
  const rows = top.slice(1, 6)
  const blinds = stories.filter((s) => s.blindspot).sort(byCoverage).slice(0, 2)
  const topics = topicsOf(stories, lang).filter((x) => x.count >= 2).slice(0, 2)
  if (!lead) return <Empty>{t('noStories')}</Empty>
  return (
    <div className="stack gap40 front-page">
      <section className="hero">
        <div className="hero-text">
          <h2 className="hero-h">{t('heroTitle')}</h2>
          <p className="lead muted">{t('heroSub')}</p>
        </div>
        <StatsRibbon stories={stories} />
      </section>

      <div className="front">
        <aside className="front-recap">
          <Recap stories={top} />
        </aside>
        <section className="front-lead" aria-label={t('topStory')}>
          <LeadStory s={lead} />
          <div className="rows">
            {rows.map((s) => <StoryRow key={s.id} s={s} />)}
          </div>
        </section>
        <aside className="front-blind" aria-labelledby="fb-h">
          <div className="blind-head">
            <BlindIcon size={26} />
            <h2 id="fb-h">{t('blindTitle')}</h2>
          </div>
          <p className="small muted">{t('blindShort')}</p>
          {blinds.map((s) => <BlindCard key={s.id} s={s} />)}
          <a href={href.blindspots} className="ghost-btn center-btn">{t('seeAll')}</a>
        </aside>
      </div>

      <section className="stack gap16" aria-labelledby="data-h">
        <header>
          <h2 id="data-h" className="display-2">{t('dataTitle')}</h2>
          <p className="muted">{t('dataSub', { h: hours })}</p>
        </header>
        <div className="data-grid">
          <div className="card section chart-card span-2">
            <h3 className="h2">{t('matrixTitle')}</h3>
            <p className="sub">{t('matrixSub')}</p>
            <CoverageMatrix stories={top} />
          </div>
          <div className="card section chart-card">
            <h3 className="h2">{t('scatterTitle')}</h3>
            <p className="sub">{t('scatterSub')}</p>
            <EmotionScatter stories={stories} />
          </div>
          <div className="card section chart-card">
            <h3 className="h2">{t('volumeTitle')}</h3>
            <p className="sub">{t('volumeSub', { n: stories.length })}</p>
            <CampVolume stories={stories} />
          </div>
        </div>
      </section>

      {topics.map((tp) => (
        <section key={tp.key} className="stack gap16 topic-sec">
          <header className="row between center wrap gap12">
            <h2 className="display-2">{t('topicNews', { t: tp.label })}</h2>
            <div className="row gap8">
              <FollowButton tag={tp.key} />
              <a href={href.topic(tp.key)} className="ghost-btn">{t('readMore')}</a>
            </div>
          </header>
          <div className="tiles">
            {stories.filter((s) => s.tags.includes(tp.key)).sort(byLatest).slice(0, 3).map((s) => <StoryTile key={s.id} s={s} />)}
          </div>
        </section>
      ))}

      <section className="stack gap16">
        <h2 className="display-2">{t('allStories')}</h2>
        <Feed stories={[...stories].sort(byLatest)} />
      </section>
    </div>
  )
}

function Recap({ stories }: { stories: StorySummary[] }) {
  const { t, tn, pick } = useI18n()
  const agg: Record<string, number> = {}
  for (const s of stories) for (const [c, n] of Object.entries(s.coverage)) agg[c] = (agg[c] || 0) + n
  const articles = stories.reduce((n, s) => n + s.article_count, 0)
  return (
    <section className="recap" aria-labelledby="recap-h">
      <div className="art recap-art">
        <div className="art-light drift" style={{ backgroundImage: coverageGradient('recap', agg) }} />
        <div className="art-grain" />
      </div>
      <div className="recap-body">
        <p className="small muted">{tn('storiesP', stories.length)} • {tn('articles', articles)} • {t('minRead', { n: Math.max(2, Math.round(stories.length * 0.6)) })}</p>
        <h2 id="recap-h" className="recap-h">{t('digest')}</h2>
        <ol className="digest-list">
          {stories.slice(0, 6).map((s, i) => (
            <li key={s.id}>
              <span className="digest-n" aria-hidden="true">{i + 1}</span>
              <a href={href.story(s.id)}>{pick(s as unknown as Rec, 'headline')}</a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function LabeledBar({ coverage }: { coverage: Record<string, number> }) {
  const names = useNames()
  const entries = coverageEntries(coverage)
  const total = entries.reduce((n, [, v]) => n + v, 0) || 1
  return (
    <div className="lbar" aria-hidden="true">
      {entries.map(([c, n]) => {
        const p = Math.round((n / total) * 100)
        return (
          <span key={c} style={{ flex: n, background: campColor(c) }}>
            {p >= 22 ? `${names.camp(c)} ${p}%` : p >= 9 ? `${p}%` : ''}
          </span>
        )
      })}
    </div>
  )
}

function TopShare({ s }: { s: StorySummary }) {
  const { t, tn } = useI18n()
  const names = useNames()
  const [c, n] = coverageEntries(s.coverage)[0] || ['', 0]
  const p = Math.round((n / Math.max(1, s.article_count)) * 100)
  return (
    <div className="mini">
      <span className="mini-bar"><CoverageBar coverage={s.coverage} height={6} /></span>
      <span className="small">{t('topShare', { p, c: names.camp(c), s: tn('sourcesP', s.outlet_count) })}</span>
    </div>
  )
}

function LeadStory({ s }: { s: StorySummary }) {
  const { pick, lang } = useI18n()
  return (
    <article className="lead-story">
      <StoryArt story={s} className="lead-art" animate>
        <div className="lead-overlay">
          <p className="eyebrow light">{storyTags(s, lang).slice(0, 2).map((x) => x.label).join(' · ')}</p>
          <h2 className="lead-h">
            <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
          </h2>
          <LabeledBar coverage={s.coverage} />
        </div>
      </StoryArt>
    </article>
  )
}

function StoryRow({ s }: { s: StorySummary }) {
  const { pick, lang } = useI18n()
  return (
    <article className="row-story">
      <div className="grow stack gap6">
        <p className="eyebrow">{storyTags(s, lang).slice(0, 2).map((x) => x.label).join(' · ')}</p>
        <h3 className="row-h">
          <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
        </h3>
        <TopShare s={s} />
      </div>
      <StoryArt story={s} className="thumb" watermark={false} />
    </article>
  )
}

function BlindCard({ s }: { s: StorySummary }) {
  const { t, tn, pick } = useI18n()
  const label = useBlindLabel()
  return (
    <article className="blind-card">
      <StoryArt story={s} className="blind-art" watermark={false} />
      <div className="stack gap8 blind-body">
        <div className="row gap6 wrap">
          <span className="badge on">{t('blindspot')}</span>
          <span className="badge">{tn('sourcesP', s.outlet_count)}</span>
        </div>
        <h3 className="row-h">
          <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
        </h3>
        <p className="card-label"><BlindIcon size={12} />{label(s)}</p>
        <CoverageBar coverage={s.coverage} height={6} />
      </div>
    </article>
  )
}

function StoryTile({ s }: { s: StorySummary }) {
  const { pick } = useI18n()
  return (
    <article className="tile">
      <StoryArt story={s} className="tile-art" />
      <div className="stack gap8 tile-body">
        <h3 className="row-h">
          <a href={href.story(s.id)} className="stretched">{pick(s as unknown as Rec, 'headline')}</a>
        </h3>
        <TopShare s={s} />
      </div>
    </article>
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
