import { Header } from './components/Header'
import { Status } from './components/ui'
import { loadOutlets, useLoad, useUsingMock } from './data'
import { I18nProvider, useI18n } from './i18n'
import { MetaProvider } from './meta'
import { useRoute } from './router'
import { Home } from './pages/Home'
import { Story } from './pages/Story'
import { OutletPage, Outlets } from './pages/Outlets'
import { Blindspots } from './pages/Blindspots'
import { About } from './pages/About'

function Shell() {
  const route = useRoute()
  const { t } = useI18n()
  const outlets = useLoad(loadOutlets, 'outlets')
  const usingMock = useUsingMock()
  let page
  if (outlets.status !== 'ready') page = <Status kind={outlets.status} />
  else
    page = (
      <MetaProvider file={outlets.data}>
        {route.page === 'home' && <Home />}
        {route.page === 'story' && <Story key={route.id} id={route.id} />}
        {route.page === 'outlets' && <Outlets />}
        {route.page === 'outlet' && <OutletPage key={route.id} id={route.id} />}
        {route.page === 'blindspots' && <Blindspots />}
        {route.page === 'about' && <About />}
        {route.page === 'notfound' && <Status kind="notfound" />}
      </MetaProvider>
    )
  return (
    <>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        {t('skip')}
      </a>
      <Header route={route} />
      {usingMock && <div className="sample-banner" role="note">{t('sample')}</div>}
      <main id="main" tabIndex={-1} className="wrap main">
        {page}
      </main>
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
