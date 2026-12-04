import { useEffect, useState } from 'react'
import { loadStories, loadStory, mergedTarget, useLoad } from '../data'
import { timeAgo, useI18n } from '../i18n'
import { campColor } from '../camps'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { PhotoCredit, StoryArt } from '../components/art'
import { BriefingPlayer, useBriefings } from '../components/briefing'
import { ReportTimeline } from '../components/charts'
import { ClaimCard, EmotionByCamp, Highlighted } from '../components/storyParts'
import { HowEachTells, howEachTellsRows } from '../components/coverageChart'
import { WorldMap } from '../components/worldMap'
import { OutletLogo } from '../components/outletLogo'
import { prefs } from '../store'
import type { Article, StoryDetail } from '../types'
import {
  BlindIcon,
  CampChip,
  EmotionChip,
  Loaded,
  SaveButton,
  ShareButton,
  Status,
  openWidget,
  useMore,
  Widget,
  storyTags,
} from '../components/ui'

type Rec = Record<string, unknown>

const NONE = /^(none|nobody|no one|n\/a|unclear|لا أحد|لا يوجد|لا شيء|غير محدد|—|-)(\s+(explicitly|stated|صراحةً|صراحة))?[.。]?$/i
const isNone = (v: string) => !v || NONE.test(v)

export function Story({ id }: { id: string }) {
  // A story found again under a new id is folded into the first one; an old link is sent on to it.
  const st = useLoad(async () => {
    const to = mergedTarget(await loadStories(), id)
    if (to) return { moved: to }
    const s = await loadStory(id)
    return s && { s }
  }, `story:${id}`)
  const moved = st.status === 'ready' ? st.data.moved : undefined
  useEffect(() => {
    if (moved) location.replace(href.story(moved))
  }, [moved])
  if (st.status === 'loading' || moved) return <Status kind="loading" />
  if (st.status === 'error' || !st.data.s) return <Status kind="notfound" />
  return <StoryView s={st.data.s} />
}

function StoryView({ s }: { s: StoryDetail }) {
  const { t, tn, pick, lang, list } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const campOf = (outletId: string) => meta.outlet(outletId)?.camp || 'unknown'

  // Articles grouped by source (outlet), biggest first.
  const sources = new Map<string, Article[]>()
  for (const a of s.articles) sources.set(a.outlet_id, [...(sources.get(a.outlet_id) || []), a])
  const bySource = [...sources.entries()].sort((a, b) => b[1].length - a[1].length || names.outlet(a[0]).localeCompare(names.outlet(b[0])))
  const emotions = Object.entries(s.emotion_by_camp).sort((a, b) => b[1] - a[1])
  useEffect(() => prefs.visit(s.id), [s.id])
  const briefing = useBriefings().find((b) => b.story_id === s.id)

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

  const agreedMore = useMore(s.agreed_facts, 4)
  const claimsMore = useMore(s.disputed_claims, 2)
  const wordsMore = useMore(s.word_choices, 2)
  const tellsCount = howEachTellsRows(s, (a) => campOf(a.outlet_id), pick).length
  // Camps that covered it: the sample's, plus any the follow-up search found.
  const campCount = new Set([...Object.keys(s.coverage).filter((c) => s.coverage[c] > 0), ...(s.blindspot_check?.found || []).map((f) => f.camp)]).size
  // Countries behind the outlets, as in the "who covered it" chart.
  const countryCount = new Set([...s.articles.map((a) => a.outlet_id), ...(s.blindspot_check?.found || []).map((f) => f.outlet_id)].map((o) => meta.outlet(o)?.map_country).filter(Boolean)).size
  const glance: { n: number; label: string; to?: string; tone?: string }[] = [
    { n: s.outlet_count, label: t('glOutlets'), to: 'who' },
    { n: s.article_count, label: t('glArticles'), to: 'arts' },
    { n: campCount, label: t('glCamps'), to: 'who' },
    { n: s.agreed_facts.length, label: t('glAgreed'), to: s.agreed_facts.length ? 'agree' : undefined, tone: 'agree' },
    { n: s.disputed_claims.length, label: t('glDisputed'), to: s.disputed_claims.length ? 'differ' : undefined, tone: 'differ' },
    ...(s.conflict_flags.length ? [{ n: s.conflict_flags.length, label: t('glConflicts'), to: 'coi', tone: 'warn' }] : []),
  ]

  return (
    <div className="stack gap20">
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
          <ShareButton story={s} />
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

      <ul className="glance" aria-label={t('glanceLabel')}>
        {glance.map((g) => (
          <li key={g.label} className={g.tone ? `gl-${g.tone}` : undefined}>
            {g.to ? (
              <button type="button" className="gl" onClick={() => openWidget(g.to!)}>
                <span className="gl-n">{g.n}</span>
                <span className="gl-l">{g.label}</span>
              </button>
            ) : (
              <span className="gl">
                <span className="gl-n">{g.n}</span>
                <span className="gl-l">{g.label}</span>
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="story-top">
        <div className="story-top-media">
          {briefing ? <BriefingPlayer b={briefing} story={s} /> : <StoryArt story={s} className="story-banner" animate />}
        </div>
        <section id="w-who" className="card who-card" aria-labelledby="who-h">
          <h2 id="who-h" className="wg-title who-title">
            <span className="wg-icon" aria-hidden="true"><WIcon d="M8 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" /></span>
            <span className="wg-name">{t('whoCovered')}</span>
            <span className="wg-count" title={t('glCountries')}>{countryCount}</span>
          </h2>
          <WorldMap id={s.id} articles={s.articles} found={s.blindspot_check?.found} coverage={s.coverage} legend={false} />
          {s.missing_camps.length > 0 && (
            <div className="cbar-silent">
              <span className="cbar-silent-k">{t('silentOn')}</span>
              {s.missing_camps.map((c) => (
                <span key={c} className="cbar-ghost" style={{ borderColor: campColor(c) }}>
                  {names.camp(c)} <span className="num">0</span>
                </span>
              ))}
            </div>
          )}
        </section>
        {tellsCount > 0 && (
          <Widget id="tells" className="story-top-tells" defaultOpen count={tellsCount} title={t('howEachTells')} icon={<WIcon d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />}>
            <HowEachTells s={s} />
          </Widget>
        )}
      </div>

      <div className="wgrid">
        {s.agreed_facts.length > 0 && (
          <Widget id="agree" count={s.agreed_facts.length} tone="agree" title={t('agreed')} icon={<WIcon d="M5 12.5l4.5 4.5L19 7.5" />} info={t('agreedSub')}>
            <ul className="facts">
              {agreedMore.shown.map((f, i) => (
                <li key={i}>
                  <Highlighted
                    text={pick(f as unknown as Rec, 'text')}
                    terms={(lang === 'ar' ? f.highlights_ar : f.highlights_en)?.length ? (lang === 'ar' ? f.highlights_ar! : f.highlights_en!) : storyTags(s, lang).map((x) => x.label)}
                  />
                </li>
              ))}
            </ul>
            {agreedMore.button}
          </Widget>
        )}

        {s.disputed_claims.length > 0 && (
          <Widget id="differ" count={s.disputed_claims.length} title={t('differ')} icon={<WIcon d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4" />} info={t('differSub')}>
            <div className="stack gap10">
              {claimsMore.shown.map((c, i) => (
                <ClaimCard key={i} c={c} n={i + 1} />
              ))}
            </div>
            {claimsMore.button}
          </Widget>
        )}

        {s.word_choices.length > 0 && (
          <Widget id="words" count={s.word_choices.length} title={t('words')} icon={<WIcon d="M7 7h4v4H8a1 1 0 0 0-1 1v1M13 7h4v4h-3a1 1 0 0 0-1 1v1" />} info={t('wordsSub')}>
            <ul className="wd-list">
              {wordsMore.shown.map((w, wi) => (
                <li key={wi}>
                  <p className="wd-concept">{pick(w as unknown as Rec, 'concept')}</p>
                  <ul className="wd-terms">
                    {w.terms.map((term, ti) => (
                      <li key={ti} title={wordsMore.all || !term.outlets.length ? undefined : list(term.outlets.map(names.outlet))}>
                        <span className="wd-term">
                          <span lang="ar" dir="rtl">«{term.term}»</span>
                          {lang === 'en' && term.term_en && <span className="small muted term-en">{term.term_en}</span>}
                        </span>
                        <span className="wd-by">
                          {term.camps.map((cid) => <CampChip key={cid} id={cid} />)}
                          {term.outlets.length > 0 && (
                            <span className={wordsMore.all ? 'small muted wd-outlets' : 'sr-only'}>{list(term.outlets.map(names.outlet))}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            {wordsMore.button}
          </Widget>
        )}

        {blameRows.length > 0 && (
          <Widget id="blame" count={blameRows.length} title={t('blame')} icon={<WIcon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01" />} info={t('blameSub')}>
            <div className="table-box wg-table">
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
          </Widget>
        )}

        {emotions.length > 0 && (
          <Widget id="emo" count={emotions.length} title={t('emotionByCamp')} icon={<WIcon d="M3 12h3l3-7 4 14 3-7h5" />} info={t('emotionSub')}>
            <EmotionByCamp s={s} />
          </Widget>
        )}

        {s.articles.length > 1 && (
          <Widget id="when" count={s.articles.length} title={t('whenTitle')} icon={<WIcon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />} info={t('whenSub')}>
            <ReportTimeline articles={s.articles} />
          </Widget>
        )}

        {s.conflict_flags.length > 0 && (
          <Widget id="coi" count={s.conflict_flags.length} tone="warn" title={t('conflicts')} icon={<WIcon d="M12 3l9 16H3zM12 10v4M12 17h.01" />} info={t('conflictsSub')}>
            <ul className="coi-list">
              {s.conflict_flags.map((f, i) => (
                <li key={i}>
                  <a href={href.outlet(f.outlet_id)} className="strong row gap6 center"><OutletLogo id={f.outlet_id} size={18} />{names.outlet(f.outlet_id)}</a>
                  <span>{pick(f as unknown as Rec, 'reason')}</span>
                </li>
              ))}
            </ul>
          </Widget>
        )}
        {bySource.length > 0 && (
          <Widget id="arts" count={s.articles.length} title={t('allArticles')} icon={<WIcon d="M4 6h16M4 12h16M4 18h10" />} info={t('allArticlesSub')}>
            <div className="stack gap22">
              {bySource.map(([oid, list]) => (
                <div key={oid} className="stack gap10">
                  <h3 className="h3 row wrap gap8 center">
                    <OutletLogo id={oid} size={22} />
                    <a href={href.outlet(oid)}>{names.outlet(oid)}</a>
                    <CampChip id={campOf(oid)} />
                    <span className="muted small">({list.length})</span>
                  </h3>
                  {list.map((a, i) => (
                    <ArticleRow key={`${a.url}-${i}`} a={a} grouped />
                  ))}
                </div>
              ))}
            </div>
          </Widget>
        )}
      </div>

    </div>
  )
}

/** A small line icon for a widget's title. */
const WIcon = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

/** One article. Under its source's heading (`grouped`), the outlet's name is not repeated. */
function ArticleRow({ a, grouped = false }: { a: Article; grouped?: boolean }) {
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
        {!grouped && <a href={href.outlet(a.outlet_id)} className="strong row gap6 center"><OutletLogo id={a.outlet_id} size={20} />{names.outlet(a.outlet_id)}</a>}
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
