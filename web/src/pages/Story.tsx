import { useEffect } from 'react'
import { loadStory, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { campColor, emotionColor } from '../camps'
import { prefs } from '../store'
import type { Article, StoryDetail } from '../types'
import {
  BlindIcon,
  CampChip,
  CampDot,
  CoverageBar,
  CoverageLegend,
  EmotionChip,
  Loaded,
  SaveButton,
  Section,
  Status,
  storyTags,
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
  useEffect(() => prefs.visit(s.id), [s.id])

  return (
    <div className="stack gap24">
      <section className="stack gap12 narrow">
        <div className="row wrap gap6">
          {storyTags(s, lang).map((tag) => (
            <a key={tag.key} href={href.topic(tag.key)} className="tag">#{tag.label}</a>
          ))}
        </div>
        <h1 className="h1">{pick(s as unknown as Rec, 'headline')}</h1>
        <div className="row wrap gap8 center small muted">
          <span>{tn('sourcesP', s.outlet_count)} · {tn('articles', s.article_count)} · {t('updated')} {timeAgo(s.last_updated, lang)}</span>
          <span className="push" />
          <SaveButton id={s.id} />
        </div>
        {s.blindspot && (
          <p className="blind-banner">
            <BlindIcon size={14} />
            <span>{pick(s.blindspot as unknown as Rec, 'note')}</span>
          </p>
        )}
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
                          <td className="term">
                            <span lang="ar" dir="rtl">«{term.term}»</span>
                            {lang === 'en' && term.term_en && <span className="small muted term-en">{term.term_en}</span>}
                          </td>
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
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
  const showEn = lang === 'en' && !!a.title_en
  return (
    <article className="inner stack gap8">
      <div className="row wrap gap8 center small muted">
        <a href={href.outlet(a.outlet_id)} className="strong">{names.outlet(a.outlet_id)}</a>
        {o && <span className="pill">{names.control(o.control)}</span>}
        {a.published_at && <span>{timeAgo(a.published_at, lang)}</span>}
        {a.via === 'google_news' && <span title={t('viaGoogleTitle')}>{t('viaGoogle')}</span>}
        <span className="push"><EmotionChip value={a.emotion} /></span>
      </div>
      <a href={a.url} onClick={() => o && prefs.readCamp(o.camp)} className="article-title" target="_blank" rel="noopener noreferrer" title={t('readOriginal')} {...(showEn ? { lang: 'en', dir: 'ltr' } : { lang: 'ar', dir: 'rtl' })}>
        {showEn ? a.title_en : a.title}
      </a>
      {showEn && <p className="small muted" lang="ar" dir="rtl">{a.title}</p>}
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
                <Loaded key={i} text={lang === 'en' && p.text_en ? p.text_en : p.text} original={lang === 'en' && p.text_en ? p.text : undefined} why={pick(p as unknown as Rec, 'why')} />
              ))}
            </span>
          )}
        </p>
      )}
    </article>
  )
}
