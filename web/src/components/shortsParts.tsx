import { useEffect, useRef, useState, type ReactNode } from 'react'
import { campColor } from '../camps'
import { asset } from '../data'
import { useI18n, type StrKey } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import type { Article, Briefing, Lang2, StoryDetail } from '../types'
import { PhotoCredit, coverageGradient } from './art'
import { Highlighted } from './storyParts'
import { CoverageChart } from './coverageChart'
import { OutletLogo } from './outletLogo'
import { CampChip, CampDot, coverageEntries, FoundIcon, storyTags } from './ui'
import { VisualStrips, WhatTheyShow, hasVisuals } from './shortsVisuals'

type Rec = Record<string, unknown>

/* ---------- Data helpers (Shorts reads the newer fields; the rest of the app does not) ---------- */

/** The outlet's own link when the collector found it behind a Google News link. */
export const articleLink = (a: Article) => a.publisher_url || a.url
/** The article's photo, or one found for it later. */
export const articlePhoto = (a: Article) => a.image || a.photo || ''

/** The blind spot after the follow-up search when there is one, else the original. */
/**
 * Every camp that covered the story: those in the sample, then those only the follow-up search found
 * (with how many articles it found), so the count matches the story's own "N of 8".
 */
function campsOf(s: StoryDetail, found: { camp: string }[]) {
  const sample = coverageEntries(s.coverage).map(([c]) => c)
  const extra = new Map<string, number>()
  for (const f of found) if (!sample.includes(f.camp)) extra.set(f.camp, (extra.get(f.camp) || 0) + 1)
  return { all: [...sample, ...extra.keys()], sample, extra }
}

/** A camp chip for a camp only the follow-up search found: marked, with the count of articles it found. */
function FoundChip({ id, n }: { id: string; n?: number }) {
  const { t } = useI18n()
  const names = useNames()
  return (
    <span className="pill found-pill" title={t('foundLater')}>
      <CampDot id={id} />
      {names.camp(id)}
      <FoundIcon />
      {n != null && <b>{n}</b>}
      <span className="sr-only">{t('foundLater')}</span>
    </span>
  )
}

function blindOf(s: StoryDetail) {
  const c = s.blindspot_check
  if (c) return { b: c.blindspot, missing: c.missing_camps || [], checked: !!c.checked, found: c.found || [] }
  return { b: s.blindspot, missing: s.missing_camps, checked: false, found: [] }
}

/** The vertical briefing in the reader's language, or the other one. */
export function pickShort(b: Briefing | undefined, lang: Lang2) {
  const sh = b?.shorts
  if (!sh?.videos) return null
  const other: Lang2 = lang === 'ar' ? 'en' : 'ar'
  const use = sh.videos[lang] ? lang : sh.videos[other] ? other : null
  if (!use) return null
  return { lang: use, src: sh.videos[use]!, captions: sh.captions?.[use], poster: sh.poster, fallback: use !== lang }
}

function CheckedMark() {
  const { t } = useI18n()
  return (
    <span className="checked-mark">
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.2-4.2M8.5 11l1.8 1.8 3.4-3.6" />
      </svg>
      {t('checkedSearch')}
    </span>
  )
}

const Chevron = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl"><path d="M9 6l6 6-6 6" /></svg>
)

/** Set when a detail view is opened from the feed, so its back button can simply go back. */
export const detailNav = { fromFeed: false }

/** A card in a story's horizontal row: kicker, body, and a link to its detail view inside Shorts. */
function Card({ kicker, children, id, more, className = '', bg }: { kicker?: ReactNode; children: ReactNode; id: string; more?: string; className?: string; bg?: string }) {
  const { t } = useI18n()
  return (
    <article className={`fc ${className}`} style={bg ? { backgroundImage: bg } : undefined}>
      <div className="fc-inner">
        {kicker && <p className="fc-kicker">{kicker}</p>}
        <div className="fc-body">{children}</div>
        {more && (
          <a className="fc-more" href={href.shorts(id, more)} onClick={() => (detailNav.fromFeed = true)}>
            {t('seeInFull')}
            <Chevron />
          </a>
        )}
      </div>
    </article>
  )
}

/** "Not found in our sample from: …" */
function MissingLine({ camps, className = 'fc-lead' }: { camps: string[]; className?: string }) {
  const { t, list } = useI18n()
  const names = useNames()
  if (!camps.length) return null
  return (
    <p className={className}>
      {t('notInSample')}: <b>{list(camps.map(names.camp))}</b>
    </p>
  )
}

/* ---------- 1. Hero: the vertical briefing, or an intro built from the data ---------- */

// Sound stays on for the rest of the session once the reader turns it on.
let soundOn = false

function HeroVideo({ b, s }: { b: Briefing; s: StoryDetail }) {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(!soundOn)
  const v = pickShort(b, lang)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Plays only while most of it is on screen; swiping away, or opening a detail view, pauses it.
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !document.querySelector('.shorts-detail')) {
          el.muted = !soundOn
          setMuted(!soundOn)
          el.play().catch(() => {})
        } else el.pause()
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [v?.src])
  if (!v) return null
  const poster = v.poster ? asset(v.poster) : undefined
  const toggle = () => {
    const el = ref.current
    if (!el) return
    soundOn = el.muted
    el.muted = !el.muted
    setMuted(el.muted)
    if (el.paused) el.play().catch(() => {})
  }
  return (
    <article className="fc fc-video">
      {poster && <div className="fc-video-bg" style={{ backgroundImage: `url("${poster}")` }} aria-hidden="true" />}
      {/* Keyed by its file: a <source> change alone doesn't reload a <video>, so switching language would keep the old film. */}
      <video key={v.src} ref={ref} className="fc-video-el" playsInline muted loop preload="metadata" poster={poster} lang={v.lang} onClick={toggle}>
        <source src={asset(v.src)} type="video/mp4" />
        {v.captions && <track kind="captions" src={asset(v.captions)} srcLang={v.lang} label={v.lang === 'ar' ? 'العربية' : 'English'} />}
      </video>
      <button type="button" className={`fc-sound${muted ? '' : ' on'}`} onClick={toggle} aria-pressed={!muted}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9h4l5-4v14l-5-4H4z" />
          {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
        </svg>
        {muted ? t('tapSound') : t('soundOff')}
      </button>
      {/* Only a small label on top: the film has its own titles and captions. */}
      <p className="fc-video-tag">{t('videoBriefings')}{v.fallback && ` · ${t(v.lang === 'en' ? 'englishOnly' : 'arabicOnly')}`}</p>
      <h2 className="sr-only">{headlineOf(s, lang)}</h2>
    </article>
  )
}

const headlineOf = (s: StoryDetail, lang: string) => ((s as unknown as Rec)[`headline_${lang}`] as string) || s.headline_ar || s.headline_en

const firstSentence = (text: string) => {
  // Not after a short capitalised abbreviation such as "Maj." or "Dr.".
  const m = text.match(/^.*?(?<!\b(?:Maj|Gen|Col|Lt|Capt|Brig|Adm|Sgt|Dr|Mr|Mrs|Ms|St|No))[.!؟?](\s|$)/)
  return (m ? m[0] : text).trim()
}

function HeroIntro({ s }: { s: StoryDetail }) {
  const { t, lang, pick } = useI18n()
  const camps = coverageEntries(s.coverage).length
  // The story's photo, else the first article photo (including ones found later).
  const art = s.articles.find((a) => articlePhoto(a))
  const photo = s.image?.url ? s.image : art ? { url: articlePhoto(art), outlet_id: art.outlet_id, article_url: articleLink(art) } : null
  const [broken, setBroken] = useState(false)
  return (
    <article className="fc fc-hero" style={{ backgroundImage: coverageGradient(s.id, s.coverage) }}>
      {photo && !broken && (
        <>
          <img className="fc-hero-img" src={photo.url} alt="" referrerPolicy="no-referrer" decoding="async" onError={() => setBroken(true)} />
          <div className="fc-hero-shade" />
          <PhotoCredit outlet={photo.outlet_id} url={photo.article_url} />
        </>
      )}
      <div className="fc-hero-text">
        <p className="fc-kicker light rise" style={{ animationDelay: '0.05s' }}>{storyTags(s, lang).slice(0, 3).map((x) => `#${x.label}`).join('  ')}</p>
        <h2 className="fc-title rise" style={{ animationDelay: '0.15s' }}>{pick(s as unknown as Rec, 'headline')}</h2>
        <p className="fc-lead rise" style={{ animationDelay: '0.3s' }}>{firstSentence(pick(s as unknown as Rec, 'summary'))}</p>
        <p className="fc-stat rise" style={{ animationDelay: '0.45s' }}>{t('outletsCamps', { o: s.outlet_count, c: camps })}</p>
      </div>
    </article>
  )
}

/* ---------- 2. Who covered it ---------- */

function CovCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  return (
    <Card id={s.id} more="cov" kicker={t('whoCovered')} className="fc-cov">
      <CoverageChart s={s} missing={blindOf(s).missing} mode="compact" />
    </Card>
  )
}

/* ---------- 3. Blind spot ---------- */

function FoundList({ found, max }: { found: ReturnType<typeof blindOf>['found']; max?: number }) {
  const { t, lang } = useI18n()
  const names = useNames()
  if (!found.length) return null
  return (
    <div className="stack gap6">
      <p className="small muted">{t('foundLater')}:</p>
      {found.slice(0, max).map((f, i) => (
        <a key={i} className="fc-found" href={f.url} target="_blank" rel="noopener noreferrer" lang="ar" dir="rtl">
          <CampDot id={f.camp} /> <OutletLogo id={f.outlet_id} size={16} /> <b lang={lang}>{names.outlet(f.outlet_id)}</b> {f.title}
        </a>
      ))}
    </div>
  )
}

function BlindCard({ s }: { s: StoryDetail }) {
  const { t, pick } = useI18n()
  const { b, missing, checked, found } = blindOf(s)
  const { all: camps, sample, extra } = campsOf(s, found)
  return (
    <Card id={s.id} more="blind" kicker={t('blindspot')} className="fc-blind">
      {b ? (
        <>
          <p className="fc-big">{pick(b as unknown as Rec, 'note')}</p>
          {checked && <CheckedMark />}
          <MissingLine camps={missing} />
          <FoundList found={found} max={2} />
        </>
      ) : (
        <>
          <p className="fc-big">{t('coveredAcross', { n: camps.length })}</p>
          <p className="fc-lead">{t('noBlindHere')}</p>
          {checked && <CheckedMark />}
          <div className="row wrap gap6">
            {sample.map((c) => <CampChip key={c} id={c} />)}
            {[...extra.keys()].map((c) => <FoundChip key={c} id={c} />)}
          </div>
          <MissingLine camps={missing} className="small muted" />
        </>
      )}
    </Card>
  )
}

/* ---------- 4. Same event, different words ---------- */

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The headline with any of its loaded phrases marked. */
function Marked({ text, phrases }: { text: string; phrases: string[] }) {
  const ps = [...new Set(phrases.map((p) => p.replace(/^[«"“]|[»"”]$/g, '').trim()).filter((p) => p.length > 1 && text.includes(p)))]
  if (!ps.length) return <>{text}</>
  const re = new RegExp(`(${ps.sort((a, b) => b.length - a.length).map(esc).join('|')})`, 'g')
  return <>{text.split(re).map((part, i) => (ps.includes(part) ? <mark key={i}>{part}</mark> : part))}</>
}

function useCampOf() {
  const meta = useMeta()
  return (a: Article) => meta.outlet(a.outlet_id)?.camp || 'unknown'
}

function headlinePair(s: StoryDetail, campOf: (a: Article) => string) {
  const ranked = s.articles
    .map((a) => ({ a, camp: campOf(a), score: a.loaded_phrases.length * 10 + a.emotion / 10 }))
    .sort((x, y) => y.score - x.score)
  const first = ranked[0]
  const second = first && ranked.find((x) => x.camp !== first.camp)
  return first && second ? [first, second] : null
}

/** One headline, in the reader's language when a translation exists, loaded phrases marked. */
function Headline({ a, className }: { a: Article; className: string }) {
  const { lang } = useI18n()
  const en = lang === 'en' && !!a.title_en
  const phrases = a.loaded_phrases.map((p) => (en ? p.text_en || '' : p.text))
  return (
    <p className={className} lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>
      <Marked text={en ? a.title_en! : a.title} phrases={phrases} />
    </p>
  )
}

function Terms({ w }: { w: StoryDetail['word_choices'][number] }) {
  const { lang, pick } = useI18n()
  return (
    <p className="fc-lead small">
      <span className="muted">{pick(w as unknown as Rec, 'concept')}:</span>{' '}
      {w.terms.map((x, i) => (
        <span key={i} className="term-pill" style={{ borderColor: campColor(x.camps[0] || '') }}>
          «{lang === 'en' && x.term_en ? x.term_en : x.term}»
        </span>
      ))}
    </p>
  )
}

function WordsCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  const names = useNames()
  const campOf = useCampOf()
  const pair = headlinePair(s, campOf)
  if (!pair) return null
  const w = s.word_choices.find((x) => x.terms.length > 1)
  return (
    <Card id={s.id} more="words" kicker={t('sameEvent')} className="fc-words">
      <p className="small muted">{t('sameEventSub')}</p>
      <div className="duo">
        {pair.map(({ a, camp }) => (
          <div key={a.url} className="duo-side" style={{ borderTopColor: campColor(camp) }}>
            <p className="duo-who"><CampDot id={camp} />{names.camp(camp)} · <span className="muted">{names.outlet(a.outlet_id)}</span></p>
            <Headline a={a} className="duo-h" />
          </div>
        ))}
      </div>
      {w && <Terms w={{ ...w, terms: w.terms.slice(0, 3) }} />}
    </Card>
  )
}

/* ---------- 5. What they show ---------- */

function VisualsCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  return (
    <Card id={s.id} more="visuals" kicker={t('whatTheyShow')} className="fc-visuals">
      <VisualStrips s={s} />
    </Card>
  )
}

/* ---------- 6. Guess the camp ---------- */

const QKEY = 'btn-quiz-v1'
type QuizState = { answers: Record<string, { pick: string; ok: boolean }>; streak: number; best: number }
const readQuiz = (): QuizState => {
  try {
    return { answers: {}, streak: 0, best: 0, ...JSON.parse(localStorage.getItem(QKEY) || '{}') }
  } catch {
    return { answers: {}, streak: 0, best: 0 }
  }
}

function QuizCard({ s }: { s: StoryDetail }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const q = s.quiz
  const [state, setState] = useState(readQuiz)
  if (!q) return null
  const done = state.answers[s.id]
  const camps = meta.file.camps.map((c) => c.id)
  const choose = (c: string) => {
    if (done) return
    const ok = c === q.camp
    const cur = readQuiz()
    const streak = ok ? cur.streak + 1 : 0
    const next = { answers: { ...cur.answers, [s.id]: { pick: c, ok } }, streak, best: Math.max(cur.best, streak) }
    try {
      localStorage.setItem(QKEY, JSON.stringify(next))
    } catch {
      /* private mode: keep it for this card only */
    }
    setState(next)
  }
  const all = Object.values(state.answers)
  const en = lang === 'en' && !!q.headline_en
  return (
    <Card id={s.id} kicker={t('guessCamp')} className="fc-quiz">
      <p className="small muted">{t('guessSub')}</p>
      <p className="quiz-h" lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>«{en ? q.headline_en : q.headline}»</p>
      <div className="quiz-opts" role="group" aria-label={t('guessCamp')}>
        {camps.map((c) => {
          const state2 = done ? (c === q.camp ? ' right' : c === done.pick ? ' wrong' : ' faded') : ''
          return (
            <button key={c} type="button" className={`quiz-opt${state2}`} onClick={() => choose(c)} disabled={!!done} style={{ ['--c' as string]: campColor(c) }}>
              <CampDot id={c} />
              {names.camp(c)}
            </button>
          )
        })}
      </div>
      {done && (
        <div className="quiz-reveal" role="status">
          <p className="fc-big">{done.ok ? t('guessRight') : t('guessWrong')}</p>
          <p>{t('guessAnswer', { c: names.camp(q.camp), o: names.outlet(q.outlet_id) })}</p>
          {pick(q as unknown as Rec, 'why') && <p className="fc-lead small">{pick(q as unknown as Rec, 'why')}</p>}
        </div>
      )}
      <p className="small muted num">{t('guessScore', { n: state.streak, a: all.filter((x) => x.ok).length, b: all.length })}</p>
      <a className="small quiz-more" href={href.play}>{t('playFull')} ›</a>
    </Card>
  )
}

/* ---------- 7. What everyone agrees on ---------- */

function Facts({ s, max }: { s: StoryDetail; max?: number }) {
  const { lang, pick } = useI18n()
  return (
    <ul className="facts fc-facts">
      {s.agreed_facts.slice(0, max).map((f, i) => {
        const terms = (lang === 'ar' ? f.highlights_ar : f.highlights_en) || []
        return (
          <li key={i}>
            <Highlighted text={pick(f as unknown as Rec, 'text')} terms={terms.length ? terms : storyTags(s, lang).map((x) => x.label)} />
          </li>
        )
      })}
    </ul>
  )
}

function AgreeCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  return (
    <Card id={s.id} more="agree" kicker={t('agreed')} className="fc-agree">
      <Facts s={s} max={4} />
    </Card>
  )
}

/* ---------- 8. Open the full story (the existing story page, as it is) ---------- */

function OpenCard({ s }: { s: StoryDetail }) {
  const { t, tn } = useI18n()
  return (
    <Card id={s.id} className="fc-open" bg={coverageGradient(s.id + 'open', s.coverage)}>
      <div className="fc-open-inner">
        <p className="fc-big">{t('openFull')}</p>
        <p className="fc-lead">{t('openFullSub')}</p>
        <p className="fc-stat">{tn('articles', s.article_count)} · {tn('sourcesP', s.outlet_count)}</p>
        <a className="fc-cta" href={href.story(s.id)}>{t('openFull')}</a>
      </div>
    </Card>
  )
}

/* ---------- The whole row of cards for one story ---------- */

export function useStoryCards(s: StoryDetail, b: Briefing | undefined) {
  const campOf = useCampOf()
  const cards: { key: string; node: ReactNode }[] = []
  cards.push({ key: 'hero', node: b && pickShort(b, 'ar') ? <HeroVideo b={b} s={s} /> : <HeroIntro s={s} /> })
  cards.push({ key: 'cov', node: <CovCard s={s} /> })
  cards.push({ key: 'blind', node: <BlindCard s={s} /> })
  // Needs two headlines from two different camps.
  if (headlinePair(s, campOf)) cards.push({ key: 'words', node: <WordsCard s={s} /> })
  if (hasVisuals(s)) cards.push({ key: 'visuals', node: <VisualsCard s={s} /> })
  if (s.quiz) cards.push({ key: 'quiz', node: <QuizCard s={s} /> })
  if (s.agreed_facts.length) cards.push({ key: 'agree', node: <AgreeCard s={s} /> })
  cards.push({ key: 'open', node: <OpenCard s={s} /> })
  return cards
}

/* ---------- Detail views: the expanded analysis behind a card, inside Shorts ---------- */

export const DETAIL_CARDS = ['cov', 'blind', 'words', 'visuals', 'agree'] as const
const DETAIL_TITLE: Record<string, StrKey> = { cov: 'whoCovered', blind: 'blindspot', words: 'sameEvent', visuals: 'whatTheyShow', agree: 'agreed' }

export function detailTitle(card: string): StrKey | null {
  return DETAIL_TITLE[card] || null
}

export function ShortsDetailBody({ s, card }: { s: StoryDetail; card: string }) {
  if (card === 'cov') return <CovDetail s={s} />
  if (card === 'blind') return <BlindDetail s={s} />
  if (card === 'words') return <WordsDetail s={s} />
  if (card === 'visuals') return <WhatTheyShow s={s} />
  if (card === 'agree') return <AgreeDetail s={s} />
  return null
}

function ArticleRow({ a }: { a: Article }) {
  const names = useNames()
  const [broken, setBroken] = useState(false)
  const photo = articlePhoto(a)
  return (
    <a className="sd-art" href={articleLink(a)} target="_blank" rel="noopener noreferrer">
      {photo && !broken ? (
        <img src={photo} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        <span className="sd-art-ph" aria-hidden="true" />
      )}
      <span className="stack gap4">
        <span className="small muted row gap6 center"><OutletLogo id={a.outlet_id} size={16} />{names.outlet(a.outlet_id)}</span>
        <Headline a={a} className="sd-art-h" />
      </span>
    </a>
  )
}

function byCamp(s: StoryDetail, campOf: (a: Article) => string) {
  return coverageEntries(s.coverage)
    .map(([camp]) => ({ camp, arts: s.articles.filter((a) => campOf(a) === camp) }))
    .filter((g) => g.arts.length)
}

function CovDetail({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  const names = useNames()
  const campOf = useCampOf()
  return (
    <div className="stack gap24">
      <CoverageChart s={s} missing={blindOf(s).missing} />
      <h3 className="h3">{t('articlesByCamp')}</h3>
      {byCamp(s, campOf).map((g) => (
        <div key={g.camp} className="sd-group" style={{ borderInlineStartColor: campColor(g.camp) }}>
          <p className="sd-group-h"><CampDot id={g.camp} /> {names.camp(g.camp)} <span className="muted num">· {g.arts.length}</span></p>
          {g.arts.map((a) => <ArticleRow key={a.url} a={a} />)}
        </div>
      ))}
    </div>
  )
}

function BlindDetail({ s }: { s: StoryDetail }) {
  const { t, pick } = useI18n()
  const { b, missing, checked, found } = blindOf(s)
  const { all: camps, sample, extra } = campsOf(s, found)
  return (
    <div className="stack gap16">
      <p className="sd-lead">{b ? pick(b as unknown as Rec, 'note') : `${t('coveredAcross', { n: camps.length })}. ${t('noBlindHere')}`}</p>
      {checked && <CheckedMark />}
      <div className="row wrap gap6">
        {sample.map((c) => <CampChip key={c} id={c} count={s.coverage[c]} />)}
        {[...extra].map(([c, n]) => <FoundChip key={c} id={c} n={n} />)}
      </div>
      <MissingLine camps={missing} />
      <FoundList found={found} />
    </div>
  )
}

function WordsDetail({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  const names = useNames()
  const campOf = useCampOf()
  return (
    <div className="stack gap24">
      {s.word_choices.length > 0 && (
        <div className="stack gap8">
          <h3 className="h3">{t('wordChoices')}</h3>
          {s.word_choices.map((w, i) => <Terms key={i} w={w} />)}
        </div>
      )}
      <h3 className="h3">{t('everyHeadline')}</h3>
      <p className="small muted">{t('sameEventSub')}</p>
      {byCamp(s, campOf).map((g) => (
        <div key={g.camp} className="sd-group" style={{ borderInlineStartColor: campColor(g.camp) }}>
          <p className="sd-group-h"><CampDot id={g.camp} /> {names.camp(g.camp)}</p>
          {g.arts.map((a) => (
            <a key={a.url} className="sd-line" href={articleLink(a)} target="_blank" rel="noopener noreferrer">
              <span className="small muted row gap6 center"><OutletLogo id={a.outlet_id} size={16} />{names.outlet(a.outlet_id)}</span>
              <Headline a={a} className="duo-h" />
            </a>
          ))}
        </div>
      ))}
    </div>
  )
}

function AgreeDetail({ s }: { s: StoryDetail }) {
  const { t, pick, list } = useI18n()
  const names = useNames()
  return (
    <div className="stack gap24">
      <Facts s={s} />
      {s.disputed_claims.length > 0 && (
        <div className="stack gap12">
          <h3 className="h3">{t('differ')}</h3>
          {s.disputed_claims.map((c, i) => (
            <div key={i} className="sd-claim">
              <p className="sd-claim-h">{pick(c as unknown as Rec, 'claim')}</p>
              {c.asserted_by.length > 0 && <p className="small"><span className="muted">{t('assertedBy')}:</span> {list(c.asserted_by.map(names.camp))}</p>}
              {c.disputed_by.length > 0 && <p className="small"><span className="muted">{t('disputedBy')}:</span> {list(c.disputed_by.map(names.camp))}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
