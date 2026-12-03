import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { href, type Route } from '../router'

export function Header({ route }: { route: Route }) {
  const { t, lang, setLang } = useI18n()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [route])
  const active = (p: string) =>
    route.page === p || (p === 'home' && route.page === 'story') || (p === 'outlets' && route.page === 'outlet')
  const links: [string, string, Parameters<typeof t>[0]][] = [
    ['home', href.home, 'navStories'],
    ['blindspots', href.blindspots, 'navBlind'],
    ['outlets', href.outlets, 'navOutlets'],
    ['about', href.about, 'navAbout'],
  ]
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <a href={href.home} className="brand">
          <span className="brand-name">{lang === 'ar' ? 'خلف الخبر' : 'Behind the News'}</span>
          <span className="brand-tag">{t('tagline')}</span>
        </a>
        <button
          type="button"
          className="btn icon-btn menu-btn"
          aria-label={t('menu')}
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen(!open)}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <nav id="main-nav" aria-label={t('menu')} className={`main-nav${open ? ' open' : ''}`}>
          {links.map(([p, h, k]) => (
            <a key={p} href={h} className={active(p) ? 'active' : ''} aria-current={active(p) ? 'page' : undefined}>
              {t(k)}
            </a>
          ))}
        </nav>
        <button
          type="button"
          className="btn lang-btn"
          lang={lang === 'ar' ? 'en' : 'ar'}
          aria-label={t('switchLangLabel')}
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        >
          {t('switchLang')}
        </button>
      </div>
    </header>
  )
}
