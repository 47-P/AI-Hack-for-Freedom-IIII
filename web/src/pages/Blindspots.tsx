import { useState } from 'react'
import { loadStories, useLoad } from '../data'
import { useI18n } from '../i18n'
import { useNames } from '../meta'
import { href } from '../router'
import { CampChip, CampDot, Status, coverageEntries } from '../components/ui'

export function Blindspots() {
  const { t, pick } = useI18n()
  const names = useNames()
  const st = useLoad(loadStories, 'stories')
  const [camp, setCamp] = useState<string | null>(null)
  if (st.status !== 'ready') return <Status kind={st.status} />

  const items = st.data.stories.filter((s) => s.blindspot)
  const missedCamps = [...new Set(items.flatMap((s) => s.missing_camps))]
  const shown = camp ? items.filter((s) => s.missing_camps.includes(camp)) : items

  return (
    <div className="stack gap24">
      <section className="stack gap8 intro">
        <h1 className="h1">{t('blindTitle')}</h1>
        <p className="lead">{t('blindIntro')}</p>
      </section>

      {missedCamps.length > 0 && (
        <div role="group" aria-label={t('filterCamp')} className="row wrap gap8 filters">
          <button type="button" className={`filter${camp === null ? ' on' : ''}`} aria-pressed={camp === null} onClick={() => setCamp(null)}>
            {t('allCamps')}
          </button>
          {missedCamps.map((c) => (
            <button key={c} type="button" className={`filter${camp === c ? ' on' : ''}`} aria-pressed={camp === c} onClick={() => setCamp(camp === c ? null : c)}>
              <CampDot id={c} />
              {t('missedBy')} {names.camp(c)}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="status">{t('noBlind')}</p>
      ) : (
        <section className="stack gap14">
          {shown.map((s) => (
            <article key={s.id} className="card blind-row">
              <div className="blind-main stack gap8">
                <span className="small strong muted">
                  {s.blindspot!.kind === 'only' ? t('kindOnly') : t('kindIgnored')}
                  {pick(s.blindspot as unknown as Record<string, unknown>, 'note') ? ` · ${pick(s.blindspot as unknown as Record<string, unknown>, 'note')}` : ''}
                </span>
                <h2 className="story-title"><a href={href.story(s.id)}>{pick(s as unknown as Record<string, unknown>, 'headline')}</a></h2>
              </div>
              <div className="blind-side stack gap8">
                <div className="row wrap gap6 small center">
                  <span className="muted">{t('coveredBy')}:</span>
                  {coverageEntries(s.coverage).map(([c, n]) => <CampChip key={c} id={c} count={n} />)}
                </div>
                {s.missing_camps.length > 0 && (
                  <div className="row wrap gap6 small center">
                    <span className="muted">{t('ignoredBy')}:</span>
                    {s.missing_camps.map((c) => <CampChip key={c} id={c} dashed />)}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
