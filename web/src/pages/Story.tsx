import { useEffect, useState } from 'react'
import { loadStory, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { campColor } from '../camps'
import { PhotoCredit, StoryArt } from '../components/art'
import { BriefingPlayer, useBriefings } from '../components/briefing'
import { CheckedMark } from '../components/feedParts'
import { WhatTheyShow, hasVisuals } from '../components/visuals'
import { ReportTimeline } from '../components/charts'
import { ClaimCard, CoveragePie, EmotionByCamp, Highlighted } from '../components/storyParts'
import { prefs } from '../store'
import type { Article, StoryDetail } from '../types'
import {
  BlindIcon,
  CampChip,
  EmotionChip,
  Loaded,
  SaveButton,
  Section,
  Status,
  storyTags,
} from '../components/ui'

type Rec = Record<string, unknown>

const NONE = /^(none|nobody|no one|n\/a|unclear|لا أحد|لا يوجد|لا شيء|غير محدد|—|-)(\s+(explicitly|stated|صراحةً|صراحة))?[.。]?$/i
const isNone = (v: string) => !v || NONE.test(v)

export function Story({ id, section }: { id: string; section?: string }) {
  const st = useLoad(() => loadStory(id), `story:${id}`)
  if (st.status === 'loading') return <Status kind="loading" />
  if (st.status === 'error') return <Status kind="notfound" />
  return <StoryView s={st.data} section={section} />
}

function StoryView({ s, section }: { s: StoryDetail; section?: string }) {
  const { t, tn, pick, lang, list } = useI18n()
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
  const briefing = useBriefings().find((b) => b.story_id === s.id)

  // Deep links from the feed (#/story/<id>?s=visuals) open at that section.
  useEffect(() => {
    if (!section) return
    const id = requestAnimationFrame(() => {
      const el = document.getElementById(section)
      ;(el?.closest('section') || el)?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(id)
  }, [s.id, section])

  // Blame map: leave out "none" answers, rows with nothing to say, and columns that are empty everywhere.
  const roles = ['villain', 'victim', 'hero'] as const
  const blameRows = s.blame_map
    .map((b) => {
      const row = { camp: b.camp } as { camp: string } & Record<(typeof roles)[number], string>
      for (const k of roles) {
        const v = (pick(b as unknown as Rec, k) || '').trim()
        row[k] = isNone(v) ? '' : v
      }
      return row
    })
    .filter((r) => roles.some((k) => r[k]))
  const blameCols = roles.filter((k) => blameRows.some((r) => r[k]))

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
        {(s.editor_note_ar || s.editor_note_en) && (
          <p className="editor-note">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            <b>{t('editorChecked')}</b>
            <span>{pick(s as unknown as Rec, 'editor_note')}</span>
          </p>
        )}
        {s.blindspot && (
          <div className="blind-banner" id="blind">
            <BlindIcon size={14} />
            <span className="stack gap6">
              <span>{pick(s.blindspot as unknown as Rec, 'note')}</span>
              {s.blindspot.checked && <CheckedMark />}
              {(s.blindspot.found || []).length > 0 && (
                <span className="small">
                  {t('foundLater')}:{' '}
                  {s.blindspot.found!.map((f, i) => (
                    <span key={i}>
                      {i > 0 && (lang === 'ar' ? '، ' : ', ')}
                      <a href={f.url} target="_blank" rel="noopener noreferrer">{names.outlet(f.outlet_id)}</a>
                    </span>
                  ))}
                </span>
              )}
            </span>
          </div>
        )}
        <p className="lead">{pick(s as unknown as Rec, 'summary')}</p>
      </section>

      {briefing ? <BriefingPlayer b={briefing} story={s} /> : <StoryArt story={s} className="story-banner" animate />}

      <Section id="cov" title={t('whoCovered')} sub={t('whoCoveredSub')}>
        <CoveragePie coverage={s.coverage} missing={s.missing_camps} />
      </Section>

      {hasVisuals(s) && (
        <Section id="visuals" title={t('whatTheyShow')} sub={t('whatTheyShowSub')}>
          <WhatTheyShow s={s} />
        </Section>
      )}

      <div className="split">
        <div className="split-main stack gap24">
          {s.agreed_facts.length > 0 && (
            <Section id="agree" title={t('agreed')} sub={t('agreedSub')} tone="agree">
              <ul className="facts">
                {s.agreed_facts.map((f, i) => (
                  <li key={i}>
                    <Highlighted
                      text={pick(f as unknown as Rec, 'text')}
                      terms={(lang === 'ar' ? f.highlights_ar : f.highlights_en)?.length ? (lang === 'ar' ? f.highlights_ar! : f.highlights_en!) : storyTags(s, lang).map((x) => x.label)}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {s.disputed_claims.length > 0 && (
            <Section id="differ" title={t('differ')} sub={t('differSub')}>
              <div className="stack gap14">
                {s.disputed_claims.map((c, i) => (
                  <ClaimCard key={i} c={c} n={i + 1} />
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
                                <span className="small muted">{list(term.outlets.map(names.outlet))}</span>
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

          {blameRows.length > 0 && (
            <Section id="blame" title={t('blame')} sub={t('blameSub')}>
              <div className="table-box">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('camp')}</th>
                      {blameCols.map((k) => <th key={k} scope="col">{t(k)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {blameRows.map((b, i) => (
                      <tr key={i}>
                        <td><CampChip id={b.camp} /></td>
                        {blameCols.map((k) => <td key={k}>{b[k]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
        </div>

        {s.conflict_flags.length > 0 && (
        <aside className="split-side stack gap24">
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
        </aside>
        )}
      </div>

      {s.articles.length > 1 && (
        <Section id="when" title={t('whenTitle')} sub={t('whenSub')}>
          <ReportTimeline articles={s.articles} />
        </Section>
      )}

      {emotions.length > 0 && (
        <Section id="emo" title={t('emotionByCamp')} sub={t('emotionSub')}>
          <EmotionByCamp s={s} />
        </Section>
      )}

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
    <article className="inner stack gap8 article-row">
      {a.image && <ArticlePhoto src={a.image} url={a.url} outlet={a.outlet_id} />}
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
                <Loaded key={i} text={p.text} en={lang === 'en' ? p.text_en || undefined : undefined} why={pick(p as unknown as Rec, 'why')} />
              ))}
            </span>
          )}
        </p>
      )}
    </article>
  )
}

function ArticlePhoto({ src, url, outlet }: { src: string; url: string; outlet: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <figure className="article-photo">
      <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      <PhotoCredit outlet={outlet} url={url} />
    </figure>
  )
}
