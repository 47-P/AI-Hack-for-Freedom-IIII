import { loadStories, loadStory, useLoad } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { campColor } from '../camps'
import { CampDot, Section, Status } from '../components/ui'
import type { Outlet, StoryDetail } from '../types'

export function Outlets() {
  const { t, tn } = useI18n()
  const meta = useMeta()
  const names = useNames()
  // Group outlets by camp, in the order the camps are listed.
  const order = meta.file.camps.map((c) => c.id)
  const byCamp = new Map<string, Outlet[]>()
  for (const o of meta.file.outlets) byCamp.set(o.camp, [...(byCamp.get(o.camp) || []), o])
  const camps = [...byCamp.keys()].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  return (
    <div className="stack gap24">
      <section className="stack gap6 intro">
        <h1 className="h1">{t('outletsTitle')}</h1>
        <p className="lead">{t('outletsIntro')}</p>
      </section>
      {camps.map((c) => (
        <section key={c} className="stack gap10" aria-labelledby={`camp-${c}`}>
          <h2 id={`camp-${c}`} className="h3 row gap8 center">
            <CampDot id={c} size={12} />
            {names.camp(c)}
          </h2>
          <div className="outlet-grid">
            {byCamp.get(c)!.map((o) => (
              <a key={o.id} href={href.outlet(o.id)} className="card outlet-tile">
                <span className="strong">{names.outlet(o.id)}</span>
                <span className="small muted">{names.control(o.control)}</span>
                {o.articles_collected != null && <span className="small muted">{tn('articles', o.articles_collected)}</span>}
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

export function OutletPage({ id }: { id: string }) {
  const { t, tn, lang, pick } = useI18n()
  const meta = useMeta()
  const names = useNames()
  const o = meta.outlet(id)
  // stories.json counts camps, not outlets, so open the stories this outlet's
  // camp covered and keep those with an article from this outlet.
  const stories = useLoad(async () => {
    const all = await loadStories()
    if (!all || !o) return []
    const candidates = all.stories.filter((s) => (s.coverage[o.camp] || 0) > 0)
    const details = await Promise.all(candidates.map((s) => loadStory(s.id)))
    return details.filter((d): d is StoryDetail => !!d && d.articles.some((a) => a.outlet_id === o.id)).slice(0, 10)
  }, `outlet-stories:${id}`)
  if (!o) return <Status kind="notfound" />
  const color = campColor(o.camp)
  const initial = (lang === 'ar' ? o.name_ar : o.name_en).replace(/^(ال|Al[- ])/i, '').trim().charAt(0)
  const host = o.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
  const recent = stories.status === 'ready' ? stories.data : []
  // In Arabic mode use the Arabic version of a research field when the data has one.
  type Field = 'owner' | 'based_in' | 'status' | 'notes' | 'label_note'
  const field = (k: Field) => {
    const ar = o[`${k}_ar` as const]
    return lang === 'ar' && ar ? { text: ar, lang: 'ar' } : { text: o[k], lang: 'en' }
  }
  const F = (k: Field) => {
    const f = field(k)
    return <span lang={f.lang} dir="auto">{f.text || '—'}</span>
  }
  const notes = field('notes')
  const labelNote = field('label_note')
  const anyEnglish = lang === 'ar' && (['owner', 'based_in', 'status', 'notes'] as Field[]).some((k) => o[k] && field(k).lang === 'en')

  return (
    <div className="stack gap24">
      <section className="row wrap gap20 center">
        <div className="avatar" style={{ background: color }} aria-hidden="true">{initial}</div>
        <div className="stack gap6 grow">
          <h1 className="h1">{names.outlet(o.id)}</h1>
          {lang === 'ar' ? <span className="small muted" lang="en" dir="ltr">{o.name_en}</span> : <span className="small muted" lang="ar" dir="rtl">{o.name_ar}</span>}
          <div className="row wrap gap8 small">
            <span className="pill camp-pill"><CampDot id={o.camp} />{t('camp')}: {names.camp(o.camp)}</span>
            <span className="pill">{t('control')}: {names.control(o.control)}</span>
            {o.website && (
              <a href={o.website} target="_blank" rel="noopener noreferrer" dir="ltr">{host} ↗</a>
            )}
          </div>
        </div>
      </section>

      <div className="split">
        <section className="card split-main facts-grid">
          <div><p className="k">{t('owner')}</p><p className="v">{F('owner')}</p></div>
          <div><p className="k">{t('basedIn')}</p><p className="v">{F('based_in')}</p></div>
          <div><p className="k">{t('status')}</p><p className="v">{F('status')}</p></div>
          <div><p className="k">{t('affiliation')}</p><p className="v" lang="en" dir="auto">{o.affiliation || '—'}</p></div>
          {o.articles_collected != null && (
            <div><p className="k">{t('collected')}</p><p className="v">{tn('articles', o.articles_collected)}</p></div>
          )}
        </section>
        <section className="card split-side stack gap10">
          <h2 className="h3">{t('sources')}</h2>
          {o.sources.length === 0 && <span className="muted">—</span>}
          {o.sources.map((s, i) =>
            o.source_links[i] ? (
              <a key={i} href={o.source_links[i]} target="_blank" rel="noopener noreferrer" dir="auto">{s} ↗</a>
            ) : (
              <span key={i} dir="auto">{s}</span>
            ),
          )}
          {o.source_links.slice(o.sources.length).map((l, i) => (
            <a key={`x${i}`} href={l} target="_blank" rel="noopener noreferrer" dir="ltr" className="small">{l.replace(/^https?:\/\//, '')}</a>
          ))}
          <p className="small muted">{t('labelDisclaimer')}</p>
        </section>
      </div>

      {(notes.text || labelNote.text) && (
        <Section id="notes" title={t('notes')} tone="warn">
          {notes.text && <p className="body" lang={notes.lang} dir="auto">{notes.text}</p>}
          {labelNote.text && (
            <p className="body small"><span className="muted">{t('labelNote')}:</span> <span lang={labelNote.lang} dir="auto">{labelNote.text}</span></p>
          )}
        </Section>
      )}
      {anyEnglish && <p className="small muted">{t('englishNote')}</p>}

      <Section id="recent" title={t('recentStories')}>
        {recent.length === 0 ? (
          <p className="muted">{t('noRecent')}</p>
        ) : (
          <ul className="link-list">
            {recent.map((s) => (
              <li key={s.id}><a href={href.story(s.id)}>{pick(s as unknown as Record<string, unknown>, 'headline')}</a></li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
