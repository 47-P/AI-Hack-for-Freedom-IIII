import { useState } from 'react'
import { loadStories, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href, type Route } from '../router'
import { topicsOf } from '../topics'

function Mark() {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="var(--surface-2)" />
      <path d="M13 9l-6 7 6 7" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 9l6 7-6 7" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Search from the top bar: Explore picks the query up, whether or not it is already open. */
export const SEARCH_KEY = 'btn-q'
function runSearch(q: string) {
  const v = q.trim()
  if (!v) return
  try {
    sessionStorage.setItem(SEARCH_KEY, v)
  } catch {
    /* private mode: Explore still opens */
  }
  window.dispatchEvent(new CustomEvent('btn-search', { detail: v }))
  if (!location.hash.startsWith(href.explore)) location.hash = href.explore
}

const SearchIcon = ({ size = 20 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
)

/**
 * The top bar on every screen: brand, a search field, language and settings, and below them a row of
 * section tabs followed by the topics in the news. On phones the tabs scroll sideways.
 */
export function Header({ route }: { route: Route }) {
  const { t, lang, setLang } = useI18n()
  const [q, setQ] = useState('')
  const st = useLoad(loadStories, 'stories')
  const topics = st.status === 'ready' ? topicsOf(st.data.stories, lang).slice(0, 6) : []
  const pg = route.page
  const tab = route.page === 'briefing' ? route.tab : null
  const inner = pg === 'story' || pg === 'outlet' || pg === 'topic' || pg === 'saved' || pg === 'history'
  const tabs = [
    { key: 'home', href: href.home, label: t('tabHome'), on: tab === 'latest' },
    { key: 'foryou', href: href.foryou, label: t('tabForYou'), on: tab === 'foryou' },
    { key: 'following', href: href.following, label: t('following'), on: pg === 'following' || pg === 'saved' || pg === 'history' },
    { key: 'blind', href: href.blindspots, label: t('blindTitle'), on: tab === 'blindspots' },
    { key: 'shorts', href: href.shorts(), label: t('shorts'), on: pg === 'shorts' },
    { key: 'owners', href: href.outlets, label: t('whoOwns'), on: pg === 'outlets' || pg === 'outlet' },
  ]
  return (
    <header className="topbar">
      <div className="topbar-inner">
        {inner ? (
          <button type="button" className="icon-btn tb-back" aria-label={t('back')} title={t('back')} onClick={() => (history.length > 1 ? history.back() : (location.hash = href.home))}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        ) : null}
        <a href={href.home} className="brand">
          <Mark />
          <span className="brand-name">{lang === 'ar' ? 'خلف الخبر' : 'Behind the News'}</span>
        </a>
        <form
          className="tb-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            runSearch(q)
          }}
        >
          <SearchIcon />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('searchLabel')} />
        </form>
        <span className="push" />
        <a href={href.explore} className="icon-btn tb-search-btn" aria-label={t('searchLabel')} title={t('searchLabel')}>
          <SearchIcon size={22} />
        </a>
        <button
          type="button"
          className="chip-btn"
          lang={lang === 'ar' ? 'en' : 'ar'}
          aria-label={t('switchLangLabel')}
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        >
          {lang === 'ar' ? 'EN' : 'ع'}
        </button>
        <a href={href.about} className={`icon-btn${pg === 'about' ? ' on' : ''}`} aria-label={t('navAbout')} title={t('navAbout')}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.8M12 17h.01" />
          </svg>
        </a>
      </div>
      <nav className="tb-tabs" aria-label={t('menu')}>
        {tabs.map((x) => (
          <a key={x.key} href={x.href} className={x.on ? 'on' : ''} aria-current={x.on ? 'page' : undefined}>
            {x.label}
          </a>
        ))}
        {topics.length > 0 && <span className="tb-sep" aria-hidden="true" />}
        {topics.map((x) => {
          const on = route.page === 'topic' && route.tag === x.key
          return (
            <a key={x.key} href={href.topic(x.key)} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
              {x.label}
            </a>
          )
        })}
      </nav>
    </header>
  )
}

export function BottomNav({ route }: { route: Route }) {
  const { t } = useI18n()
  const p = route.page
  const items = [
    {
      key: 'briefing',
      href: href.home,
      label: t('briefing'),
      on: p === 'briefing' || p === 'story',
      icon: <path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" />,
    },
    {
      key: 'shorts',
      href: href.shorts(),
      label: t('shorts'),
      on: p === 'shorts',
      icon: <><rect x="6" y="3" width="12" height="18" rx="3" /><path d="M10.5 9.5v5l4-2.5z" fill="currentColor" /></>,
    },
    {
      key: 'explore',
      href: href.explore,
      label: t('explore'),
      on: p === 'explore' || p === 'topic' || p === 'outlets' || p === 'outlet',
      icon: (
        <>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </>
      ),
    },
    {
      key: 'following',
      href: href.following,
      label: t('following'),
      on: p === 'following' || p === 'saved' || p === 'history',
      icon: <path d="M6 3h12v18l-6-4-6 4z" />,
    },
  ]
  return (
    <nav className="bottom-nav" aria-label={t('menu')}>
      {items.map((it) => (
        <a key={it.key} href={it.href} className={it.on ? 'on' : ''} aria-current={it.on ? 'page' : undefined}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {it.icon}
          </svg>
          <span>{it.label}</span>
        </a>
      ))}
    </nav>
  )
}
