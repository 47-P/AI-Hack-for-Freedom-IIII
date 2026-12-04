import { useEffect, useState } from 'react'
import { loadStories, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href } from '../router'
import { prefs, usePrefs } from '../store'
import { byCoverage, byLatest, topicLabel, topicsOf, type Topic } from '../topics'
import type { StorySummary } from '../types'
import { SEARCH_KEY } from '../components/Header'
import { BlindIcon, CoverageBar, Empty, PageTitle, Segmented, Status, StoryCard } from '../components/ui'

type Rec = Record<string, unknown>

export function FollowButton({ tag, compact = false }: { tag: string; compact?: boolean }) {
  const { t } = useI18n()
  const on = usePrefs().topics.includes(tag)
  return (
    <button
      type="button"
      className={`follow-btn${on ? ' on' : ''}${compact ? ' compact' : ''}`}
      aria-pressed={on}
      onClick={() => prefs.toggleTopic(tag)}
      title={on ? t('unfollow') : t('follow')}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {on ? <path d="M5 12l5 5 9-10" /> : <path d="M12 5v14M5 12h14" />}
      </svg>
      {!compact && <span>{on ? t('unfollow') : t('follow')}</span>}
      {compact && <span className="sr-only">{on ? t('unfollow') : t('follow')}</span>}
    </button>
  )
}

function TopicRow({ topic }: { topic: Topic }) {
  const { tn } = useI18n()
  return (
    <li className="topic-row">
      <a href={href.topic(topic.key)} className="topic-link">
        <span className="topic-hash" aria-hidden="true">#</span>
        <span className="stack">
          <b>{topic.label}</b>
          <span className="small muted">{tn('storiesP', topic.count)}</span>
        </span>
      </a>
      <FollowButton tag={topic.key} compact />
    </li>
  )
}

export function Explore() {
  const { t, tn, pick, lang } = useI18n()
  const p = usePrefs()
  const st = useLoad(loadStories, 'stories')
  // A search typed in the top bar arrives here, on first open or while Explore is already showing.
  const [q, setQ] = useState(() => {
    try {
      return sessionStorage.getItem(SEARCH_KEY) || ''
    } catch {
      return ''
    }
  })
  useEffect(() => {
    try {
      sessionStorage.removeItem(SEARCH_KEY)
    } catch {
      /* nothing stored */
    }
    const on = (e: Event) => setQ((e as CustomEvent<string>).detail)
    window.addEventListener('btn-search', on)
    return () => window.removeEventListener('btn-search', on)
  }, [])
  const [more, setMore] = useState(false)
  const [view, setView] = useState<'trending' | 'yours'>('trending')
  if (st.status !== 'ready') return <Status kind={st.status} />
  const { stories, window_hours } = st.data
  const topics = topicsOf(stories, lang)

  const query = q.trim().toLowerCase()
  const hits = query
    ? stories.filter((s) =>
        [s.headline_ar, s.headline_en, s.summary_ar, s.summary_en, ...s.tags, ...(s.tags_ar || [])].some((x) => x?.toLowerCase().includes(query)),
      )
    : []
  const topicHits = query ? topics.filter((x) => x.label.toLowerCase().includes(query) || x.key.toLowerCase().includes(query)) : []

  const top = [...stories].sort(byCoverage)
  const blind = stories.filter((s) => s.blindspot)
  const yours = topics.filter((x) => p.topics.includes(x.key))
  const shownTopics = view === 'trending' ? topics.slice(0, 10) : yours

  return (
    <div className="stack gap24">
      <PageTitle>{t('explore')}</PageTitle>

      <div className="search" role="search">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('searchLabel')} />
      </div>

      {query ? (
        <section className="stack gap16" aria-live="polite">
          {topicHits.length > 0 && (
            <ul className="topic-list">
              {topicHits.slice(0, 5).map((x) => <TopicRow key={x.key} topic={x} />)}
            </ul>
          )}
          {hits.length > 0 ? (
            <div className="feed">{hits.map((s) => <StoryCard key={s.id} story={s} />)}</div>
          ) : (
            topicHits.length === 0 && <Empty>{t('noResults')}</Empty>
          )}
        </section>
      ) : (
        <>
          <section className="stack gap12" aria-labelledby="most-h">
            <div>
              <h2 id="most-h" className="h2">{t('mostCovered')}</h2>
              <p className="small muted">{t('mostCoveredSub', { h: window_hours })}</p>
            </div>
            <ol className="ranked">
              {top.slice(0, more ? 8 : 3).map((s, i) => (
                <li key={s.id} className="ranked-item">
                  <span className="ranked-n" aria-hidden="true">{i + 1}</span>
                  <div className="stack gap8 grow">
                    <a href={href.story(s.id)} className="ranked-title">{pick(s as unknown as Rec, 'headline')}</a>
                    <CoverageBar coverage={s.coverage} height={6} />
                    <span className="small muted">{tn('sourcesP', s.outlet_count)} · {tn('articles', s.article_count)}</span>
                  </div>
                </li>
              ))}
            </ol>
            {!more && top.length > 3 && (
              <button type="button" className="ghost-btn" onClick={() => setMore(true)}>{t('moreStories')}</button>
            )}
          </section>

          <section className="stack gap12" aria-labelledby="topics-h">
            <div className="row between center wrap gap8">
              <h2 id="topics-h" className="h2">{t('topics')}</h2>
              <Segmented
                value={view}
                onChange={setView}
                label={t('topics')}
                options={[
                  { id: 'trending', label: t('trending') },
                  { id: 'yours', label: `${t('yours')}${yours.length ? ` (${yours.length})` : ''}` },
                ]}
              />
            </div>
            {shownTopics.length === 0 ? (
              <Empty>{t('followedEmpty')}</Empty>
            ) : (
              <ul className="topic-list">{shownTopics.map((x) => <TopicRow key={x.key} topic={x} />)}</ul>
            )}
          </section>

          <section className="stack gap12" aria-labelledby="coll-h">
            <h2 id="coll-h" className="h2">{t('collections')}</h2>
            <div className="collections">
              <a className="collection blind" href={href.blindspots}>
                <span className="eyebrow">{t('collection')}</span>
                <BlindIcon size={22} />
                <b>{t('mightMissed')}</b>
                <span className="small">{t('mightMissedSub')}</span>
                <span className="small strong">{tn('storiesP', blind.length)}</span>
              </a>
              <a className="collection owners" href={href.outlets}>
                <span className="eyebrow">{t('collection')}</span>
                <svg aria-hidden="true" width="34" height="22" viewBox="0 0 34 22">
                  <rect x="0" y="6" width="9" height="16" rx="2" fill="currentColor" opacity=".55" />
                  <rect x="12" y="0" width="9" height="22" rx="2" fill="currentColor" />
                  <rect x="24" y="10" width="9" height="12" rx="2" fill="currentColor" opacity=".75" />
                </svg>
                <b>{t('whoOwns')}</b>
                <span className="small">{t('whoOwnsSub')}</span>
              </a>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export function TopicPage({ tag }: { tag: string }) {
  const { t, lang } = useI18n()
  const st = useLoad(loadStories, 'stories')
  if (st.status !== 'ready') return <Status kind={st.status} />
  const stories: StorySummary[] = st.data.stories.filter((s) => s.tags.includes(tag)).sort(byLatest)
  const label = topicLabel(st.data.stories, tag, lang)
  return (
    <div className="stack gap20">
      <div className="row between center wrap gap12">
        <PageTitle>
          <span className="topic-hash" aria-hidden="true">#</span>
          {label}
        </PageTitle>
        <FollowButton tag={tag} />
      </div>
      <p className="muted">{t('topicStories', { t: label })}</p>
      {stories.length === 0 ? <Empty>{t('noStories')}</Empty> : <div className="feed">{stories.map((s) => <StoryCard key={s.id} story={s} />)}</div>}
    </div>
  )
}
