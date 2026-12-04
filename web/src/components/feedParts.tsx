import { useEffect, useRef, useState, type ReactNode } from 'react'
import { campColor } from '../camps'
import { asset } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import type { Article, Briefing, StoryDetail } from '../types'
import { PhotoCredit, coverageGradient } from './art'
import { pickVideo } from './briefing'
import { CoveragePie, Highlighted } from './storyParts'
import { CampChip, CampDot, coverageEntries, storyTags } from './ui'
import { VisualStrips, hasVisuals } from './visuals'

type Rec = Record<string, unknown>

/* ---------- Small shared bits ---------- */

export function CheckedMark() {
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

/** A card in a story's horizontal row: kicker, body, and a link into the full page at the matching section. */
function Card({ kicker, children, id, section, className = '', bg }: { kicker?: ReactNode; children: ReactNode; id: string; section?: string; className?: string; bg?: string }) {
  const { t } = useI18n()
  return (
    <article className={`fc ${className}`} style={bg ? { backgroundImage: bg } : undefined}>
      <div className="fc-inner">
        {kicker && <p className="fc-kicker">{kicker}</p>}
        <div className="fc-body">{children}</div>
        {section !== undefined && (
          <a className="fc-more" href={href.story(id, section || undefined)}>
            {t('seeInFull')}
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl"><path d="M9 6l6 6-6 6" /></svg>
          </a>
        )}
      </div>
    </article>
  )
}

/* ---------- 1. Hero: the briefing video, or an intro built from the data ---------- */

// Sound stays on for the rest of the session once the reader turns it on.
let soundOn = false

function HeroVideo({ b, s }: { b: Briefing; s: StoryDetail }) {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(!soundOn)
  const v = pickVideo(b, lang)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Plays only while most of it is on screen; scrolling or swiping away pauses it.
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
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
  const poster = b.poster ? asset(b.poster) : undefined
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
      <video ref={ref} className="fc-video-el" playsInline muted loop preload="metadata" poster={poster} lang={v.lang} onClick={toggle}>
        <source src={asset(v.src)} type="video/mp4" />
      </video>
      <button type="button" className={`fc-sound${muted ? '' : ' on'}`} onClick={toggle} aria-pressed={!muted}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9h4l5-4v14l-5-4H4z" />
          {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
        </svg>
        {muted ? t('tapSound') : t('soundOff')}
      </button>
      {/* Only a small label on top: the film has its own titles and burned-in captions. */}
      <p className="fc-video-tag">{t('videoBriefings')}{v.fallback && ` · ${t(v.lang === 'en' ? 'englishOnly' : 'arabicOnly')}`}</p>
      <h2 className="sr-only">{headlineOf(s, lang)}</h2>
    </article>
  )
}

const headlineOf = (s: StoryDetail, lang: string) => ((s as unknown as Rec)[`headline_${lang}`] as string) || s.headline_ar || s.headline_en

const firstSentence = (text: string) => {
  const m = text.match(/^.*?[.!؟?](\s|$)/)
  return (m ? m[0] : text).trim()
}

function HeroIntro({ s }: { s: StoryDetail }) {
  const { t, lang, pick } = useI18n()
  const camps = coverageEntries(s.coverage).length
  const photo = s.image?.url ? s.image : null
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

/* ---------- 3. Blind spot ---------- */

function BlindCard({ s }: { s: StoryDetail }) {
  const { t, pick, list, lang } = useI18n()
  const names = useNames()
  const camps = coverageEntries(s.coverage).map(([c]) => c)
  const b = s.blindspot
  return (
    <Card id={s.id} section={b ? 'blind' : 'cov'} kicker={t('blindspot')} className="fc-blind">
      {b ? (
        <>
          <p className="fc-big">{pick(b as unknown as Rec, 'note')}</p>
          {b.checked && <CheckedMark />}
          {s.missing_camps.length > 0 && (
            <p className="fc-lead">
              {t('notCovered')}: <b>{list(s.missing_camps.map(names.camp))}</b>
            </p>
          )}
          {(b.found || []).length > 0 && (
            <div className="stack gap6">
              <p className="small muted">{t('foundLater')}:</p>
              {b.found!.slice(0, 3).map((f, i) => (
                <a key={i} className="fc-found" href={f.url} target="_blank" rel="noopener noreferrer" lang="ar" dir="rtl">
                  <CampDot id={f.camp} /> <b lang={lang}>{names.outlet(f.outlet_id)}</b> {f.title}
                </a>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="fc-big">{t('coveredAcross', { n: camps.length })}</p>
          <p className="fc-lead">{t('noBlindHere')}</p>
          <div className="row wrap gap6">{camps.map((c) => <CampChip key={c} id={c} />)}</div>
          {s.missing_camps.length > 0 && (
            <p className="small muted">{t('notCovered')}: {list(s.missing_camps.map(names.camp))}</p>
          )}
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

function headlinePair(s: StoryDetail, campOf: (a: Article) => string) {
  const ranked = s.articles
    .map((a) => ({ a, camp: campOf(a), score: a.loaded_phrases.length * 10 + a.emotion / 10 }))
    .sort((x, y) => y.score - x.score)
  const first = ranked[0]
  const second = first && ranked.find((x) => x.camp !== first.camp)
  return first && second ? [first, second] : null
}

function WordsCard({ s }: { s: StoryDetail }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const campOf = (a: Article) => meta.outlet(a.outlet_id)?.camp || 'unknown'
  const pair = headlinePair(s, campOf)
  if (!pair) return null
  const w = s.word_choices.find((x) => x.terms.length > 1)
  return (
    <Card id={s.id} section={w ? 'words' : 'arts'} kicker={t('sameEvent')} className="fc-words">
      <p className="small muted">{t('sameEventSub')}</p>
      <div className="duo">
        {pair.map(({ a, camp }) => {
          const en = lang === 'en' && !!a.title_en
          const phrases = a.loaded_phrases.map((p) => (en ? p.text_en || '' : p.text))
          return (
            <div key={a.url} className="duo-side" style={{ borderTopColor: campColor(camp) }}>
              <p className="duo-who"><CampDot id={camp} />{names.camp(camp)} · <span className="muted">{names.outlet(a.outlet_id)}</span></p>
              <p className="duo-h" lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>
                <Marked text={en ? a.title_en! : a.title} phrases={phrases} />
              </p>
            </div>
          )
        })}
      </div>
      {w && (
        <p className="fc-lead small">
          <span className="muted">{pick(w as unknown as Rec, 'concept')}:</span>{' '}
          {w.terms.slice(0, 3).map((x, i) => (
            <span key={i} className="term-pill" style={{ borderColor: campColor(x.camps[0] || '') }}>
              «{lang === 'en' && x.term_en ? x.term_en : x.term}»
            </span>
          ))}
        </p>
      )}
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
    <Card id={s.id} section="arts" kicker={t('guessCamp')} className="fc-quiz">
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
    </Card>
  )
}

/* ---------- The whole row of cards for one story ---------- */

export function storyCards(s: StoryDetail, b: Briefing | undefined) {
  const cards: { key: string; node: ReactNode }[] = []
  const vid = b && pickVideo(b, 'ar')
  cards.push({ key: 'hero', node: vid ? <HeroVideo b={b!} s={s} /> : <HeroIntro s={s} /> })
  cards.push({ key: 'cov', node: <CovCard s={s} /> })
  cards.push({ key: 'blind', node: <BlindCard s={s} /> })
  if (s.articles.length > 1) cards.push({ key: 'words', node: <WordsCard s={s} /> })
  if (hasVisuals(s)) cards.push({ key: 'visuals', node: <VisualsCard s={s} /> })
  if (s.quiz) cards.push({ key: 'quiz', node: <QuizCard s={s} /> })
  if (s.agreed_facts.length) cards.push({ key: 'agree', node: <AgreeCard s={s} /> })
  cards.push({ key: 'open', node: <OpenCard s={s} /> })
  return cards
}

function CovCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  return (
    <Card id={s.id} section="cov" kicker={t('whoCovered')} className="fc-cov">
      <CoveragePie coverage={s.coverage} missing={s.missing_camps} />
    </Card>
  )
}

function VisualsCard({ s }: { s: StoryDetail }) {
  const { t } = useI18n()
  return (
    <Card id={s.id} section="visuals" kicker={t('whatTheyShow')} className="fc-visuals">
      <VisualStrips s={s} />
    </Card>
  )
}

function AgreeCard({ s }: { s: StoryDetail }) {
  const { t, lang, pick } = useI18n()
  return (
    <Card id={s.id} section="agree" kicker={t('agreed')} className="fc-agree">
      <ul className="facts fc-facts">
        {s.agreed_facts.slice(0, 4).map((f, i) => {
          const terms = (lang === 'ar' ? f.highlights_ar : f.highlights_en) || []
          return (
            <li key={i}>
              <Highlighted text={pick(f as unknown as Rec, 'text')} terms={terms.length ? terms : storyTags(s, lang).map((x) => x.label)} />
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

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
