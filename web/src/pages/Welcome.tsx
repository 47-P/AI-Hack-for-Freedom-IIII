import { useState } from 'react'
import { asset, loadStories, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href } from '../router'
import { prefs } from '../store'
import { byCoverage, topicsOf } from '../topics'
import { CoverageBar, CoverageLegend, Status, StoryCard } from '../components/ui'

const MIN = 3

/** First-visit welcome: two short screens on what the site does, then a topic picker. */
export function Welcome() {
  const { t, lang, setLang } = useI18n()
  const st = useLoad(loadStories, 'stories')
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<string[]>(() => prefs.get().topics)
  if (st.status !== 'ready') return <Status kind={st.status} />
  const stories = [...st.data.stories].sort(byCoverage)
  const example = stories[0]
  const topics = topicsOf(stories, lang).slice(0, 18)

  const finish = (topics: string[]) => {
    prefs.finishOnboarding(topics)
    location.replace(href.home)
  }
  const toggle = (k: string) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k])

  return (
    <div className="welcome">
      <div className="welcome-top">
        <div className="dots" aria-hidden="true">
          {[0, 1, 2].map((i) => <span key={i} className={i === step ? 'on' : ''} />)}
        </div>
        <button type="button" className="chip-btn" lang={lang === 'ar' ? 'en' : 'ar'} aria-label={t('switchLangLabel')} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          {lang === 'ar' ? 'EN' : 'ع'}
        </button>
        <button type="button" className="link-btn" onClick={() => finish(picked)}>{t('skipIntro')}</button>
      </div>

      {step === 0 && (
        <section className="welcome-body">
          <img className="welcome-logo" src={asset('brand/badge-128.png')} width={96} height={96} alt={lang === 'ar' ? 'شعار خلف الخبر' : 'Behind the News logo'} decoding="async" />
          <p className="motto">{t('tagline')}</p>
          <h1 className="welcome-h">
            {t('welcome1a')} <em>{t('welcome1b')}</em>
          </h1>
          {example && (
            <div className="stack gap8">
              <p className="eyebrow">{t('exampleStory')}</p>
              <StoryCard story={example} />
              <CoverageLegend coverage={example.coverage} missing={example.missing_camps} />
            </div>
          )}
        </section>
      )}

      {step === 1 && (
        <section className="welcome-body">
          <h1 className="welcome-h">
            {t('welcome2a')} <em>{t('welcome2b')}</em>
          </h1>
          {example && (
            <div className="card section stack gap12">
              <p className="eyebrow">{t('whoCovered')}</p>
              <CoverageBar coverage={example.coverage} height={14} />
              <p className="small muted">{t('whoCoveredSub')}</p>
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="welcome-body">
          <h1 className="welcome-h">{t('welcome3')}</h1>
          <p className="muted">{t('welcome3sub')}</p>
          <div className="topic-grid" role="group" aria-label={t('topics')}>
            {topics.map((x) => {
              const on = picked.includes(x.key)
              return (
                <button key={x.key} type="button" className={`topic-pick${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(x.key)}>
                  {x.label}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <div className="welcome-foot">
        {step > 0 && (
          <button type="button" className="ghost-btn" onClick={() => setStep(step - 1)}>{t('back')}</button>
        )}
        <span className="push" />
        {step === 2 && <span className={`counter${picked.length >= MIN ? ' ok' : ''}`} aria-live="polite">{Math.min(picked.length, 99)}/{MIN}</span>}
        {step < 2 ? (
          <button type="button" className="primary-btn" onClick={() => setStep(step + 1)}>{t('continue')}</button>
        ) : (
          <button type="button" className="primary-btn" disabled={picked.length < MIN} onClick={() => finish(picked)}>{t('start')}</button>
        )}
      </div>
    </div>
  )
}
