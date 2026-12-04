import type { ReactNode } from 'react'
import { loadStories, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href, type Route } from '../router'
import { usePrefs } from '../store'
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

export function Header({ route }: { route: Route }) {
  const { t, lang, setLang } = useI18n()
  const inner = route.page === 'story' || route.page === 'outlet' || route.page === 'topic' || route.page === 'saved' || route.page === 'history'
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        {inner ? (
          <button type="button" className="icon-btn" aria-label={t('back')} title={t('back')} onClick={() => (history.length > 1 ? history.back() : (location.hash = href.home))}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        ) : null}
        <a href={href.home} className="brand">
          <Mark />
          <span className="brand-name">{lang === 'ar' ? 'خلف الخبر' : 'Behind the News'}</span>
        </a>
        <span className="push" />
        <button
          type="button"
          className="chip-btn"
          lang={lang === 'ar' ? 'en' : 'ar'}
          aria-label={t('switchLangLabel')}
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        >
          {lang === 'ar' ? 'EN' : 'ع'}
        </button>
        <a href={href.about} className={`icon-btn${route.page === 'about' ? ' on' : ''}`} aria-label={t('settings')} title={t('settings')}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </a>
      </div>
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
      key: 'feed',
      href: href.feed(),
      label: t('feed'),
      on: p === 'feed',
      icon: (
        <>
          <rect x="6" y="3" width="12" height="18" rx="3" />
          <path d="M10.5 9.5v5l4-2.5z" fill="currentColor" />
        </>
      ),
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

/** Desktop navigation down the side, in place of the top bar and bottom tabs. */
export function Sidebar({ route }: { route: Route }) {
  const { t, lang, setLang } = useI18n()
  const p = usePrefs()
  const st = useLoad(loadStories, 'stories')
  const topics = st.status === 'ready' ? topicsOf(st.data.stories, lang) : []
  const followed = topics.filter((x) => p.topics.includes(x.key))
  const trending = topics.filter((x) => !p.topics.includes(x.key)).slice(0, 6)
  const pg = route.page
  const tab = route.page === 'briefing' ? route.tab : null
  const items: { key: string; href: string; label: string; on: boolean; icon: ReactNode }[] = [
    { key: 'b', href: href.home, label: t('briefing'), on: tab === 'latest' || pg === 'story', icon: <path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" /> },
    { key: 'f', href: href.foryou, label: t('tabForYou'), on: tab === 'foryou', icon: <><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></> },
    { key: 'bl', href: href.blindspots, label: t('blindTitle'), on: tab === 'blindspots', icon: <><circle cx="8" cy="12" r="4.5" fill="currentColor" /><circle cx="16" cy="12" r="4.5" /></> },
    { key: 'sw', href: href.feed(), label: t('feed'), on: pg === 'feed', icon: <><rect x="6" y="3" width="12" height="18" rx="3" /><path d="M10.5 9.5v5l4-2.5z" fill="currentColor" /></> },
    { key: 'e', href: href.explore, label: t('explore'), on: pg === 'explore' || pg === 'topic', icon: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></> },
    { key: 'fo', href: href.following, label: t('following'), on: pg === 'following' || pg === 'saved' || pg === 'history', icon: <path d="M6 3h12v18l-6-4-6 4z" /> },
    { key: 'o', href: href.outlets, label: t('whoOwns'), on: pg === 'outlets' || pg === 'outlet', icon: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /> },
    { key: 'a', href: href.about, label: t('navAbout'), on: pg === 'about', icon: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></> },
  ]
  return (
    <aside className="sidebar" aria-label={t('menu')}>
      <a href={href.home} className="brand side-brand">
        <Mark />
        <span className="brand-name">{lang === 'ar' ? 'خلف الخبر' : 'Behind the News'}</span>
      </a>
      <a href={href.explore} className="side-search">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
        {t('searchLabel')}
      </a>
      <nav className="side-nav">
        {items.map((it) => (
          <a key={it.key} href={it.href} className={it.on ? 'on' : ''} aria-current={it.on ? 'page' : undefined}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{it.icon}</svg>
            {it.label}
          </a>
        ))}
      </nav>
      {followed.length > 0 && (
        <div className="side-group">
          <p className="side-h">{t('followedTopics')}</p>
          {followed.slice(0, 6).map((x) => <a key={x.key} href={href.topic(x.key)} className="side-topic"><span>#</span>{x.label}</a>)}
        </div>
      )}
      {trending.length > 0 && (
        <div className="side-group">
          <p className="side-h">{t('trending')}</p>
          {trending.map((x) => <a key={x.key} href={href.topic(x.key)} className="side-topic"><span>#</span>{x.label}</a>)}
        </div>
      )}
      <div className="side-foot">
        <button type="button" className="chip-btn" lang={lang === 'ar' ? 'en' : 'ar'} aria-label={t('switchLangLabel')} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {t('switchLang')}
        </button>
      </div>
    </aside>
  )
}
