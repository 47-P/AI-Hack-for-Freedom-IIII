import { useState } from 'react'
import { loadStories, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { CampDot, Status, StoryCard } from '../components/ui'
import { useNames } from '../meta'

export function Home() {
  const { t, tn, lang } = useI18n()
  const names = useNames()
  const st = useLoad(loadStories, 'stories')
  const [camp, setCamp] = useState<string | null>(null)

  if (st.status !== 'ready') return <Status kind={st.status} />
  const { stories, generated_at, window_hours } = st.data
  const camps = [...new Set(stories.flatMap((s) => Object.keys(s.coverage).filter((c) => s.coverage[c] > 0)))]
  const shown = camp ? stories.filter((s) => (s.coverage[camp] || 0) > 0) : stories

  return (
    <div className="stack gap28">
      <section className="row wrap between end gap16">
        <div className="stack gap6 intro">
          <h1 className="h1">{t('homeTitle')}</h1>
          <p className="lead">{t('homeIntro')}</p>
        </div>
        <p className="small muted">
          {t('updated')}: {timeAgo(generated_at, lang)} · {tn('lastHours', window_hours)}
        </p>
      </section>

      <div role="group" aria-label={t('filterCamp')} className="row wrap gap8 filters">
        <button type="button" className={`filter${camp === null ? ' on' : ''}`} aria-pressed={camp === null} onClick={() => setCamp(null)}>
          {t('allCamps')}
        </button>
        {camps.map((c) => (
          <button key={c} type="button" className={`filter${camp === c ? ' on' : ''}`} aria-pressed={camp === c} onClick={() => setCamp(camp === c ? null : c)}>
            <CampDot id={c} />
            {names.camp(c)}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="status">{t('noStories')}</p>
      ) : (
        <section className="story-grid">
          {shown.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
        </section>
      )}
    </div>
  )
}
