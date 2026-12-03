import { useI18n } from '../i18n'
import { href, type Route } from '../router'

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
