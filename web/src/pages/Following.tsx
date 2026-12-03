import { campColor } from '../camps'
import { loadStories, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useNames } from '../meta'
import { href } from '../router'
import { prefs, usePrefs } from '../store'
import { topicsOf } from '../topics'
import { CampDot, Empty, PageTitle, Status, StoryCard } from '../components/ui'
import { FollowButton } from './Explore'

function Chevron() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl chev">
      <path d="M9 5l7 7-7 7" />
    </svg>
  )
}

export function Following() {
  const { t, lang, list } = useI18n()
  const names = useNames()
  const p = usePrefs()
  const st = useLoad(loadStories, 'stories')
  const topics = st.status === 'ready' ? topicsOf(st.data.stories, lang) : []
  const label = (k: string) => topics.find((x) => x.key === k)?.label ?? k
  const reads = Object.entries(p.campReads).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const total = reads.reduce((n, [, v]) => n + v, 0)

  return (
    <div className="stack gap24">
      <PageTitle>{t('following')}</PageTitle>

      <div className="list-card">
        <a href={href.history} className="list-row">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </svg>
          <span className="grow">{t('history')}</span>
          <span className="count">{p.history.length}</span>
          <Chevron />
        </a>
        <a href={href.saved} className="list-row">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M6 3h12v18l-6-4-6 4z" />
          </svg>
          <span className="grow">{t('saved')}</span>
          <span className="count">{p.saved.length}</span>
          <Chevron />
        </a>
      </div>

      <section className="card section stack gap12" aria-labelledby="bal-h">
        <div>
          <h2 id="bal-h" className="h2">{t('balance')}</h2>
          <p className="small muted">{t('balanceSub')}</p>
        </div>
        {total === 0 ? (
          <p className="muted">{t('balanceEmpty')}</p>
        ) : (
          <>
            <div className="covbar" style={{ height: 12 }} role="img" aria-label={list(reads.map(([c, n]) => `${names.camp(c)} ${n}`))}>
              {reads.map(([c, n]) => <span key={c} style={{ flex: n, background: campColor(c), borderRadius: 6 }} />)}
            </div>
            <ul className="balance-list">
              {reads.map(([c, n]) => (
                <li key={c}>
                  <CampDot id={c} />
                  <span className="grow">{names.camp(c)}</span>
                  <b>{Math.round((n / total) * 100)}%</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="stack gap12" aria-labelledby="ft-h">
        <h2 id="ft-h" className="h2">{t('followedTopics')}</h2>
        {p.topics.length === 0 ? (
          <a className="card hint-card" href={href.explore}>{t('followedEmpty')}</a>
        ) : (
          <ul className="topic-list">
            {p.topics.map((k) => (
              <li key={k} className="topic-row">
                <a href={href.topic(k)} className="topic-link">
                  <span className="topic-hash" aria-hidden="true">#</span>
                  <b>{label(k)}</b>
                </a>
                <FollowButton tag={k} compact />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack gap8">
        <p className="small muted">{t('privacyNote')}</p>
        <div>
          <button type="button" className="ghost-btn" onClick={() => window.confirm(t('clearData') + '?') && prefs.clear()}>
            {t('clearData')}
          </button>
        </div>
      </section>
    </div>
  )
}

function IdList({ ids, empty, when }: { ids: string[]; empty: string; when?: Record<string, string> }) {
  const { t, lang } = useI18n()
  const st = useLoad(loadStories, 'stories')
  if (st.status !== 'ready') return <Status kind={st.status} />
  if (ids.length === 0) return <Empty>{empty}</Empty>
  const byId = new Map(st.data.stories.map((s) => [s.id, s]))
  return (
    <div className="feed">
      {ids.map((id) => {
        const s = byId.get(id)
        if (!s) return <p key={id} className="card section small muted">{t('goneStory', { h: st.data.window_hours })}</p>
        return <StoryCard key={id} story={s} label={when?.[id] ? <span className="card-label plain">{timeAgo(when[id], lang)}</span> : undefined} />
      })}
    </div>
  )
}

export function SavedPage() {
  const { t } = useI18n()
  const p = usePrefs()
  return (
    <div className="stack gap20">
      <PageTitle>{t('saved')}</PageTitle>
      <IdList ids={p.saved} empty={t('savedEmpty')} />
    </div>
  )
}

export function HistoryPage() {
  const { t } = useI18n()
  const p = usePrefs()
  return (
    <div className="stack gap20">
      <PageTitle>{t('history')}</PageTitle>
      <IdList ids={p.history.map((h) => h.id)} when={Object.fromEntries(p.history.map((h) => [h.id, h.at]))} empty={t('historyEmpty')} />
    </div>
  )
}
