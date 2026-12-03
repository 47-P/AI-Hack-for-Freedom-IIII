import { loadStory, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { campColor, emotionColor } from '../camps'
import type { Article, StoryDetail } from '../types'
import {
  BlindspotBadge,
  CampChip,
  CampDot,
  CoverageBar,
  CoverageLegend,
  EmotionChip,
  Loaded,
  Section,
  Status,
} from '../components/ui'

type Rec = Record<string, unknown>

export function Story({ id }: { id: string }) {
  const st = useLoad(() => loadStory(id), `story:${id}`)
  if (st.status === 'loading') return <Status kind="loading" />
  if (st.status === 'error') return <Status kind="notfound" />
  return <StoryView s={st.data} />
}

function StoryView({ s }: { s: StoryDetail }) {
  const { t, tn, pick, lang } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const campOf = (outletId: string) => meta.outlet(outletId)?.camp || 'unknown'

  // Articles grouped by camp, biggest group first.
  const groups = new Map<string, Article[]>()
  for (const a of s.articles) {
    const c = campOf(a.outlet_id)
    groups.set(c, [...(groups.get(c) || []), a])
  }
  const grouped = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)
  const emotions = Object.entries(s.emotion_by_camp).sort((a, b) => b[1] - a[1])

  return (
    <div className="stack gap24">
      <a href={href.home} className="small back">
        <span aria-hidden="true">{lang === 'ar' ? '→' : '←'}</span> {t('allStories')}
      </a>

      <section className="stack gap12 narrow">
        <div className="row wrap gap6 small muted">
          {(lang === 'ar' && s.tags_ar?.length ? s.tags_ar : s.tags).map((tag) => (
            <span key={tag} className="tag">{tag}</span>
          ))}
          <span>
            {tn('articles', s.article_count)} · {tn('outletsN', s.outlet_count)} · {t('updated')} {timeAgo(s.last_updated, lang)}
          </span>
          <BlindspotBadge story={s} />
        </div>
        <h1 className="h1">{pick(s as unknown as Rec, 'headline')}</h1>
        <p className="lead">{pick(s as unknown as Rec, 'summary')}</p>
      </section>

      <Section id="cov" title={t('whoCovered')} sub={t('whoCoveredSub')}>
        <CoverageBar coverage={s.coverage} height={14} />
        <CoverageLegend coverage={s.coverage} missing={s.missing_camps} />
      </Section>

      <div className="split">
        <div className="split-main stack gap24">
          {s.agreed_facts.length > 0 && (
            <Section id="agree" title={t('agreed')} sub={t('agreedSub')} tone="agree">
              <ul className="facts">
                {s.agreed_facts.map((f, i) => (
                  <li key={i}>{pick(f as unknown as Rec, 'text')}</li>
                ))}
              </ul>
            </Section>
          )}

          {s.disputed_claims.length > 0 && (
            <Section id="differ" title={t('differ')} sub={t('differSub')}>
              <div className="stack gap14">
                {s.disputed_claims.map((c, i) => (
                  <div key={i} className="inner stack gap10">
                    <p className="claim">{pick(c as unknown as Rec, 'claim')}</p>
                    <div className="row wrap gap6 small center">
                      {c.asserted_by.length > 0 && (
                        <>
                          <span className="muted">{t('assertedBy')}:</span>
                          {c.asserted_by.map((cid) => <CampChip key={cid} id={cid} />)}
                          {!!c.asserted_by_outlets?.length && (
                            <span className="muted">({c.asserted_by_outlets.map(names.outlet).join('، ')})</span>
                          )}
                        </>
                      )}
                      {c.disputed_by.length > 0 && (
                        <>
                          <span className="muted push">{t('disputedBy')}:</span>
                          {c.disputed_by.map((cid) => <CampChip key={cid} id={cid} dashed />)}
                          {!!c.disputed_by_outlets?.length && (
                            <span className="muted">({c.disputed_by_outlets.map(names.outlet).join('، ')})</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {s.word_choices.length > 0 && (
            <Section id="words" title={t('words')} sub={t('wordsSub')}>
              <div className="table-box">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('concept')}</th>
                      <th scope="col">{t('term')}</th>
                      <th scope="col">{t('usedBy')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.word_choices.flatMap((w, wi) =>
                      w.terms.map((term, ti) => (
                        <tr key={`${wi}-${ti}`}>
                          {ti === 0 && (
                            <td rowSpan={w.terms.length} className="muted">
                              {pick(w as unknown as Rec, 'concept')}
                            </td>
                          )}
                          <td className="term" lang="ar" dir="rtl">«{term.term}»</td>
                          <td>
                            <div className="row wrap gap6">
                              {term.camps.map((cid) => <CampChip key={cid} id={cid} />)}
                              {term.outlets.length > 0 && (
                                <span className="small muted">{term.outlets.map(names.outlet).join('، ')}</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {s.blame_map.length > 0 && (
            <Section id="blame" title={t('blame')} sub={t('blameSub')}>
              <div className="table-box">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('camp')}</th>
                      <th scope="col">{t('villain')}</th>
                      <th scope="col">{t('victim')}</th>
                      <th scope="col">{t('hero')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.blame_map.map((b, i) => (
                      <tr key={i}>
                        <td><CampChip id={b.camp} /></td>
                        <td>{pick(b as unknown as Rec, 'villain') || '—'}</td>
                        <td>{pick(b as unknown as Rec, 'victim') || '—'}</td>
                        <td>{pick(b as unknown as Rec, 'hero') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
        </div>

        <aside className="split-side stack gap24">
          {s.conflict_flags.length > 0 && (
            <Section
              id="coi"
              tone="warn"
              title={
                <span className="row gap8 center">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8A5A12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l9 16H3z" />
                    <path d="M12 10v4" />
                    <path d="M12 17h.01" />
                  </svg>
                  {t('conflicts')}
                </span>
              }
              sub={t('conflictsSub')}
            >
              <div className="stack gap12 small-text">
                {s.conflict_flags.map((f, i) => (
                  <div key={i}>
                    <a href={href.outlet(f.outlet_id)}><b>{names.outlet(f.outlet_id)}</b></a>: {pick(f as unknown as Rec, 'reason')}
                  </div>
                ))}
              </div>
            </Section>
          )}

          {emotions.length > 0 && (
            <Section id="emo" title={t('emotionByCamp')} sub={t('emotionSub')}>
              <div className="stack gap12">
                {emotions.map(([cid, v]) => (
                  <div key={cid} className="emo-row">
                    <span className="row gap6 center"><CampDot id={cid} />{names.camp(cid)}</span>
                    <span className="meter" role="img" aria-label={`${names.camp(cid)}: ${Math.round(v)}/100`}>
                      <span style={{ width: `${Math.max(2, Math.min(100, v))}%`, background: emotionColor(v) }} />
                    </span>
                    <span className="num">{Math.round(v)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </aside>
      </div>

      {grouped.length > 0 && (
        <Section id="arts" title={t('allArticles')} sub={t('allArticlesSub')}>
          <div className="stack gap22">
            {grouped.map(([cid, list]) => (
              <div key={cid} className="stack gap10">
                <h3 className="h3 row gap8 center">
                  <span className="dot" style={{ background: campColor(cid) }} aria-hidden="true" />
                  {names.camp(cid)} <span className="muted small">({list.length})</span>
                </h3>
                {list.map((a, i) => (
                  <ArticleRow key={`${a.url}-${i}`} a={a} />
                ))}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}

function ArticleRow({ a }: { a: Article }) {
  const { t, pick, lang } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const o = meta.outlet(a.outlet_id)
  const framing = pick(a as unknown as Rec, 'framing')
  return (
    <article className="inner stack gap8">
      <div className="row wrap gap8 center small muted">
        <a href={href.outlet(a.outlet_id)} className="strong">{names.outlet(a.outlet_id)}</a>
        {o && <span className="pill">{names.control(o.control)}</span>}
        {a.published_at && <span>{timeAgo(a.published_at, lang)}</span>}
        {a.via === 'google_news' && <span title={t('viaGoogleTitle')}>{t('viaGoogle')}</span>}
        <span className="push"><EmotionChip value={a.emotion} /></span>
      </div>
      <a href={a.url} className="article-title" target="_blank" rel="noopener noreferrer" lang="ar" dir="rtl" title={t('readOriginal')}>
        {a.title}
      </a>
      {(framing || a.loaded_phrases.length > 0) && (
        <p className="framing">
          {framing && (
            <>
              <span className="muted">{t('framing')}:</span> {framing}
            </>
          )}
          {a.loaded_phrases.length > 0 && (
            <span className="phrases">
              <span className="muted">{t('loadedPhrases')}:</span>{' '}
              {a.loaded_phrases.map((p, i) => (
                <Loaded key={i} text={p.text} why={pick(p as unknown as Rec, 'why')} />
              ))}
            </span>
          )}
        </p>
      )}
    </article>
  )
}
