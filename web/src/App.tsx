import { useEffect } from 'react'
import { BottomNav, Header, Sidebar } from './components/Header'
import { Status } from './components/ui'
import { loadOutlets, useLoad } from './data'
import { I18nProvider, useI18n } from './i18n'
import { MetaProvider } from './meta'
import { href, useRoute } from './router'
import { prefs } from './store'
import { Briefing } from './pages/Briefing'
import { Explore, TopicPage } from './pages/Explore'
import { Following, HistoryPage, SavedPage } from './pages/Following'
import { Welcome } from './pages/Welcome'
import { Story } from './pages/Story'
import { OutletPage, Outlets } from './pages/Outlets'
import { About } from './pages/About'
import { Shorts } from './pages/Shorts'

function Shell() {
  const route = useRoute()
  const { t } = useI18n()
  const outlets = useLoad(loadOutlets, 'outlets')

  // First visit to the front page goes through the short welcome; deep links open directly.
  useEffect(() => {
    if (!prefs.get().onboarded && route.page === 'briefing' && route.tab === 'latest') location.replace(href.welcome)
  }, [route])

  const welcome = route.page === 'welcome'
  const front = route.page === 'briefing' && route.tab === 'latest'
  const shorts = route.page === 'shorts'
  let page
  if (outlets.status !== 'ready') page = <Status kind={outlets.status} />
  else
    page = (
      <MetaProvider file={outlets.data}>
        {route.page === 'briefing' && <Briefing tab={route.tab} />}
        {route.page === 'explore' && <Explore />}
        {route.page === 'topic' && <TopicPage key={route.tag} tag={route.tag} />}
        {route.page === 'following' && <Following />}
        {route.page === 'saved' && <SavedPage />}
        {route.page === 'history' && <HistoryPage />}
        {route.page === 'story' && <Story key={route.id} id={route.id} />}
        {route.page === 'shorts' && <Shorts startId={route.id} card={route.card} />}
        {route.page === 'outlets' && <Outlets />}
        {route.page === 'outlet' && <OutletPage key={route.id} id={route.id} />}
        {route.page === 'about' && <About />}
        {welcome && <Welcome />}
        {route.page === 'notfound' && <Status kind="notfound" />}
      </MetaProvider>
    )
  return (
    <>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        {t('skip')}
      </a>
      <div className={welcome ? '' : `shell${shorts ? ' shorts-mode' : ''}`}>
        {!welcome && outlets.status === 'ready' && <Sidebar route={route} />}
        <div className="content">
          {!welcome && <Header route={route} />}
          <main id="main" tabIndex={-1} className={`main${route.page === 'story' ? ' wide' : ''}${front ? ' front-main' : ''}${welcome ? ' bare' : ''}${shorts ? ' shorts-main' : ''}`}>
            {/* Shorts stays mounted while the reader moves between its stories and detail views. */}
            <div className="page-enter" key={shorts ? 'shorts' : JSON.stringify(route)}>{page}</div>
          </main>
        </div>
      </div>
      {!welcome && <BottomNav route={route} />}
    </>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  )
}
