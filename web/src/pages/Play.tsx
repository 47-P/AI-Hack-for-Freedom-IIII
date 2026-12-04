import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { campColor } from '../camps'
import { loadStories, loadStory } from '../data'
import { useI18n, type StrKey } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { shareLink, shareOrCopy } from '../share'
import { buzz, sfx } from '../sfx'
import type { Article, StoryDetail, WordChoice } from '../types'
import { CampDot, Status } from '../components/ui'
import { OutletLogo } from '../components/outletLogo'
import { drawScoreCard, type Mark } from '../components/scoreCard'

/**
 * Who's behind the headline: quick-fire rounds built only from checked story data.
 * - headline: a story's quiz headline; which camp ran it?
 * - who: a term from the story's word choices; which camp used it (in our sample)?
 * - which: a concept and a camp; which of the terms did that camp use? (only when exactly one term matches)
 * - frame: an article's framing note; which camp's outlet framed it that way?
 * Each question has a visible countdown (relaxed mode turns it off). Right answers score more when quicker and
 * when on a streak. Scores stay on the device: no one else's answers are shown, because we don't collect any.
 */

type Rec = Record<string, unknown>
type Kind = 'headline' | 'who' | 'which' | 'frame'
type Mode = 'mix' | 'headline' | 'words' | 'frames'
type Term = WordChoice['terms'][number]
type Opt = { id: string; camp?: string; term?: Term }
type Q = { kind: Kind; s: StoryDetail; opts: Opt[]; correct: string; wc?: WordChoice; term?: Term; camp?: string; art?: Article }
type Answer = { pick: string | null; ok: boolean; pts: number; speed: number; streakB: number; secs: number }
type Round = { id: number; score: number; r: number; n: number; mode: Mode; at: string }
type Store = { best: number; bestStreak: number; played: number; rounds: Round[]; relaxed: boolean; sound: boolean }

const TIME = 20
const KEY = 'btn-play-v1'
const MODES: { id: Mode; n: number; title: StrKey; sub: StrKey }[] = [
  { id: 'mix', n: 10, title: 'modeMix', sub: 'modeMixSub' },
  { id: 'headline', n: 10, title: 'modeHeadline', sub: 'modeHeadlineSub' },
  { id: 'words', n: 10, title: 'modeWords', sub: 'modeWordsSub' },
  { id: 'frames', n: 8, title: 'modeFrames', sub: 'modeFramesSub' },
]
const MIX: [Kind, number][] = [['headline', 4], ['who', 3], ['which', 2], ['frame', 1]]
const KIND_LABEL: Record<Kind, StrKey> = { headline: 'kindHeadline', who: 'kindWho', which: 'kindWhich', frame: 'kindFrame' }

const readStore = (): Store => {
  const base: Store = { best: 0, bestStreak: 0, played: 0, rounds: [], relaxed: false, sound: true }
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { ...base, ...v, rounds: Array.isArray(v.rounds) ? v.rounds : [] }
  } catch {
    return base
  }
}
const writeStore = (patch: Partial<Store>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readStore(), ...patch }))
  } catch {
    /* private mode */
  }
}

function shuffle<T>(xs: T[]) {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const any = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

function useStories() {
  const [st, setSt] = useState<StoryDetail[] | null | 'error'>(null)
  useEffect(() => {
    let alive = true
    loadStories().then(async (f) => {
      if (!f) return alive && setSt('error')
      const ds = await Promise.all(f.stories.map((s) => loadStory(s.id)))
      if (alive) setSt(ds.filter((d): d is StoryDetail => !!d))
    })
    return () => {
      alive = false
    }
  }, [])
  return st
}

/** Every question the data supports, freshly shuffled. Camps offered as wrong answers never include a right one. */
function buildPool(stories: StoryDetail[], campOf: (o: string) => string | undefined, allCamps: string[]): Record<Kind, Q[]> {
  const pool: Record<Kind, Q[]> = { headline: [], who: [], which: [], frame: [] }
  const campOpts = (right: string, others: string[]) => shuffle([right, ...shuffle(others.filter((c) => c !== right)).slice(0, 3)]).map((c) => ({ id: c, camp: c }))
  for (const s of stories) {
    const covered = Object.entries(s.coverage || {}).filter(([, n]) => n > 0).map(([c]) => c)
    if (s.quiz?.camp && s.quiz.headline) {
      // The other options: camps that covered the story first, then any tracked camp, so there are always four.
      const others = [...shuffle(covered), ...shuffle(allCamps)].filter((c, i, a) => c !== s.quiz!.camp && a.indexOf(c) === i)
      pool.headline.push({ kind: 'headline', s, correct: s.quiz.camp, opts: shuffle([s.quiz.camp, ...others.slice(0, 3)]).map((c) => ({ id: c, camp: c })) })
    }
    for (const wc of s.word_choices || []) {
      if (!wc.terms || wc.terms.length < 2) continue
      const involved = [...new Set(wc.terms.flatMap((t) => t.camps))]
      for (const term of wc.terms) {
        const others = involved.filter((c) => !term.camps.includes(c))
        if (!term.camps.length || !others.length) continue
        const right = any(term.camps)
        pool.who.push({ kind: 'who', s, wc, term, correct: right, opts: campOpts(right, others) })
      }
      for (const camp of involved) {
        const mine = wc.terms.filter((t) => t.camps.includes(camp))
        if (mine.length !== 1) continue
        const rest = shuffle(wc.terms.filter((t) => t !== mine[0])).slice(0, 3)
        const opts = shuffle([mine[0], ...rest]).map((t) => ({ id: `t${wc.terms.indexOf(t)}`, term: t }))
        pool.which.push({ kind: 'which', s, wc, camp, correct: `t${wc.terms.indexOf(mine[0])}`, opts })
      }
    }
    for (const art of s.articles || []) {
      const c = campOf(art.outlet_id)
      if (!c || !(art.framing_en || art.framing_ar)) continue
      const others = covered.filter((x) => x !== c)
      if (!others.length) continue
      pool.frame.push({ kind: 'frame', s, art, correct: c, opts: campOpts(c, others) })
    }
  }
  return pool
}

/** One round: no story's headline or framing twice, and no word-choice concept twice. */
function makeRound(mode: Mode, pool: Record<Kind, Q[]>): Q[] {
  const n = MODES.find((m) => m.id === mode)!.n
  const used = new Set<string>()
  const keyOf = (q: Q) => (q.wc ? `w:${q.s.id}:${q.wc.concept_en}` : `${q.kind}:${q.s.id}`)
  const take = (qs: Q[], k: number, out: Q[]) => {
    for (const q of shuffle(qs)) {
      if (k <= 0) break
      if (used.has(keyOf(q))) continue
      used.add(keyOf(q))
      out.push(q)
      k--
    }
  }
  const out: Q[] = []
  if (mode === 'mix') {
    for (const [k, c] of MIX) take(pool[k], c, out)
    take([...pool.headline, ...pool.who, ...pool.which, ...pool.frame], n - out.length, out)
    return shuffle(out)
  }
  if (mode === 'headline') take(pool.headline, n, out)
  if (mode === 'words') take([...pool.who, ...pool.which], n, out)
  if (mode === 'frames') take(pool.frame, n, out)
  return out
}

export function Play() {
  const stories = useStories()
  const meta = useMeta()
  const [store, setStore] = useState(readStore)
  const [mode, setMode] = useState<Mode | null>(null)
  const [round, setRound] = useState(0)
  const set = (patch: Partial<Store>) => {
    writeStore(patch)
    setStore((s) => ({ ...s, ...patch }))
  }
  const qs = useMemo(() => {
    if (!mode || !Array.isArray(stories)) return []
    const campOf = (o: string) => meta.outlet(o)?.camp
    return makeRound(mode, buildPool(stories, campOf, meta.file.camps.map((c) => c.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, round, stories])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [mode, round])
  if (stories === null) return <Status kind="loading" />
  if (stories === 'error') return <Status kind="error" />
  if (!mode) return <Lobby store={store} set={set} start={(m) => { sfx.unlock(); setMode(m); setRound((r) => r + 1) }} />
  if (!qs.length) return <Status kind="notfound" />
  return (
    <Game
      key={round}
      qs={qs}
      mode={mode}
      relaxed={store.relaxed}
      sound={store.sound}
      setSound={(on) => set({ sound: on })}
      again={() => setRound((r) => r + 1)}
      lobby={() => setMode(null)}
    />
  )
}

function Switch({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" className={`play-switch${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onChange(!on)}>
      <span className="play-switch-track" aria-hidden="true"><span /></span>
      {children}
    </button>
  )
}

function CampStripe() {
  const meta = useMeta()
  return (
    <span className="play-stripe" aria-hidden="true">
      {meta.file.camps.map((c) => <span key={c.id} style={{ background: campColor(c.id) }} />)}
    </span>
  )
}

function Lobby({ store, set, start }: { store: Store; set: (p: Partial<Store>) => void; start: (m: Mode) => void }) {
  const { t, lang } = useI18n()
  return (
    <div className="play stack gap16">
      <header className="play-lobby-head">
        <CampStripe />
        <h1 className="play-title">{t('playTitle')}</h1>
        <p className="muted">{t('playLobbySub')}</p>
        {store.best > 0 && <p className="small muted">{t('playBest', { n: store.best })}</p>}
      </header>
      <div className="play-modes">
        {MODES.map((m, i) => (
          <button key={m.id} type="button" className={`play-mode${i === 0 ? ' play-mode-top' : ''}`} onClick={() => start(m.id)}>
            <span className="play-mode-t">{t(m.title)}</span>
            <span className="play-mode-s">{t(m.sub)}</span>
            <span className="play-mode-n small num">{t('playNQ', { n: m.n })} {lang === 'ar' ? '‹' : '›'}</span>
          </button>
        ))}
      </div>
      <div className="row gap8 wrap">
        <Switch on={store.relaxed} onChange={(v) => set({ relaxed: v })}>{t('playRelaxed')}</Switch>
        <Switch on={store.sound} onChange={(v) => { set({ sound: v }); if (v) { sfx.unlock(); sfx.tap() } }}>{t('playSound')}</Switch>
      </div>
      <p className="small muted">{store.relaxed ? t('playHowRelaxed') : t('playHow', { s: TIME })}</p>
    </div>
  )
}

function Game({ qs, mode, relaxed, sound, setSound, again, lobby }: {
  qs: Q[]; mode: Mode; relaxed: boolean; sound: boolean; setSound: (v: boolean) => void; again: () => void; lobby: () => void
}) {
  const { t, lang } = useI18n()
  const names = useNames()
  const [n, setN] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [shake, setShake] = useState(false)
  const [secs, setSecs] = useState(TIME)
  const t0 = useRef(performance.now())
  const bar = useRef<HTMLSpanElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const prompt = useRef<HTMLDivElement>(null)
  const done = n >= qs.length
  const q = qs[Math.min(n, qs.length - 1)]
  const ans = answers[n]
  const streak = (() => {
    let k = 0
    for (let i = answers.length - 1; i >= 0 && answers[i].ok; i--) k++
    return k
  })()
  const score = answers.reduce((a, x) => a + x.pts, 0)
  const play = (f: () => void) => sound && f()

  const choose = (id: string | null) => {
    if (ans || done) return
    const el = (performance.now() - t0.current) / 1000
    const ok = id !== null && id === q.correct
    const k = relaxed ? 0 : Math.max(0, 1 - el / TIME)
    const speed = ok ? Math.round(100 * k) : 0
    const streakB = ok ? Math.min(streak, 5) * 20 : 0
    const pts = ok ? 100 + speed + streakB : 0
    setAnswers((a) => [...a, { pick: id, ok, pts, speed, streakB, secs: Math.round(el * 10) / 10 }])
    if (ok) {
      play(sfx.right)
      buzz(25)
    } else {
      play(id === null ? sfx.timeUp : sfx.wrong)
      buzz([40, 60, 40])
      setShake(true)
      setTimeout(() => setShake(false), 450)
    }
  }
  const chooseRef = useRef(choose)
  chooseRef.current = choose

  // The countdown. It moves the bar and ring directly (no re-render per frame) and re-renders once a second.
  useEffect(() => {
    t0.current = performance.now()
    setSecs(TIME)
    if (ans || done || relaxed) return
    let raf = 0
    let last = TIME
    const C = 2 * Math.PI * 20
    const tick = () => {
      const el = (performance.now() - t0.current) / 1000
      const k = Math.max(0, 1 - el / TIME)
      if (bar.current) bar.current.style.transform = `scaleX(${k})`
      if (ring.current) ring.current.style.strokeDashoffset = String(C * (1 - k))
      const left = Math.ceil(TIME - el)
      if (left < last) {
        last = left
        setSecs(left)
        if (left <= 5 && left > 0) play(sfx.tick)
      }
      if (k <= 0) return chooseRef.current(null)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, !!ans])

  // Move focus to the new question so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (n > 0) prompt.current?.focus()
  }, [n])

  // Keys 1-4 answer; Enter moves on once answered (the Next button has focus then anyway).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.closest?.('input,textarea,select')) return
      const i = Number(e.key) - 1
      if (!ans && i >= 0 && i < q.opts.length) {
        e.preventDefault()
        chooseRef.current(q.opts[i].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, ans])

  if (done) return <Results qs={qs} answers={answers} mode={mode} sound={sound} again={again} lobby={lobby} />

  const last = n === qs.length - 1
  const low = !relaxed && !ans && secs <= 5
  return (
    <div className="play stack gap16">
      <header className="play-top">
        <div className="play-meta">
          <span className="play-kicker">{t(MODES.find((m) => m.id === mode)!.title)}</span>
          <span className="num">{t('playQ', { n: n + 1, of: qs.length })}</span>
        </div>
        <div className="play-stats" aria-live="polite">
          <span className={`play-streak${streak >= 2 ? ' hot' : ''}`} title={t('playStreak')}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 1.8 1 3 2.5 3.5C11 9 11.5 5 12 2z" /></svg>
            <span className="num">{streak}</span>
            <span className="sr-only">{t('playStreak')}</span>
          </span>
          <span className="play-score num">{t('playPts', { n: score })}</span>
          <button type="button" className="icon-ghost play-mute" aria-pressed={!sound} aria-label={sound ? t('soundOff') : t('playSound')} title={sound ? t('soundOff') : t('playSound')} onClick={() => { setSound(!sound); sfx.unlock() }}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9h4l5-4v14l-5-4H4z" />
              {sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l4 6M21 9l-4 6" />}
            </svg>
          </button>
        </div>
        <div className="play-steps" aria-hidden="true">
          {qs.map((_, i) => (
            <span key={i} className={answers[i] ? (answers[i].ok ? 'ok' : 'no') : i === n ? 'now' : ''} />
          ))}
        </div>
      </header>

      <section className={`play-card${shake ? ' shake' : ''}${ans?.ok ? ' won' : ''}`} aria-labelledby="play-h">
        <div className="play-q-top">
          <span className="play-kind">{t(KIND_LABEL[q.kind])}</span>
          {!relaxed && !ans && (
            <span className={`play-ring${low ? ' low' : ''}`} aria-hidden="true">
              <svg width="48" height="48" viewBox="0 0 48 48">
                <circle cx="24" cy="24" r="20" className="bg" />
                <circle ref={ring} cx="24" cy="24" r="20" className="fg" strokeDasharray={2 * Math.PI * 20} strokeDashoffset={0} />
              </svg>
              <span className="num">{secs}</span>
            </span>
          )}
        </div>
        {!relaxed && !ans && (
          <div className={`play-bonus${low ? ' low' : ''}`} aria-hidden="true"><span ref={bar} /></div>
        )}
        {!relaxed && !ans && (secs === 10 || secs === 5) && <span className="sr-only" role="status">{t('playSecsLeft', { s: secs })}</span>}
        <div ref={prompt} tabIndex={-1} className="play-prompt">
          <Prompt q={q} />
        </div>
        <div className="play-opts" role="group" aria-label={t(KIND_LABEL[q.kind])}>
          {q.opts.map((o, i) => {
            const st = ans ? (o.id === q.correct ? ' right' : o.id === ans.pick ? ' wrong' : ' faded') : ''
            const col = o.camp ? campColor(o.camp) : campColor(o.term?.camps[0] || '')
            return (
              <button key={o.id} type="button" className={`play-opt${st}`} onClick={() => choose(o.id)} disabled={!!ans} style={{ ['--c' as string]: o.camp ? col : 'var(--ink-2)' }}>
                <span className="play-key num" aria-hidden="true">{i + 1}</span>
                {o.camp ? (
                  <span className="play-opt-l"><CampDot id={o.camp} size={12} />{names.camp(o.camp)}</span>
                ) : (
                  <TermText term={o.term!} />
                )}
              </button>
            )
          })}
        </div>
        {ans?.ok && <Burst />}
        {ans && (
          <div className="quiz-reveal play-reveal" role="status">
            <p className={`play-verdict ${ans.ok ? 'ok' : 'no'}`}>
              {ans.ok ? t('guessRight') : ans.pick === null ? t('playTimeUp') : t('guessWrong')}
              {ans.ok && <> <bdi dir="ltr" className="play-plus num">+{ans.pts}</bdi></>}
            </p>
            {ans.ok && (ans.speed > 0 || ans.streakB > 0) && (
              <p className="row gap6 wrap small">
                {ans.speed > 0 && <span className="play-chip num">{t('playSpeed', { n: ans.speed })}</span>}
                {ans.streakB > 0 && <span className="play-chip num">{t('playStreakB', { n: ans.streakB })}</span>}
                {ans.pick !== null && <span className="muted num">{t('playSecs', { s: ans.secs.toLocaleString(lang === 'ar' ? 'ar' : 'en') })}</span>}
              </p>
            )}
            <Reveal q={q} />
            <div className="row gap8 wrap play-actions">
              <button type="button" className="btn primary" onClick={() => { play(sfx.tap); setN((i) => i + 1) }} autoFocus>
                {last ? t('playSeeScore') : t('playNextQ')}
              </button>
              <a className="btn ghost" href={href.story(q.s.id)}>{t('playEverySide')}</a>
            </div>
          </div>
        )}
      </section>
      <p className="small muted">
        {relaxed ? t('playHowRelaxed') : t('playHow', { s: TIME })} <span className="play-keys-hint">{t('playKeys')}</span>
      </p>
    </div>
  )
}

/** A word-choice term in the reader's language; English readers also see the Arabic original. */
function TermText({ term, quote = false }: { term: Term; quote?: boolean }) {
  const { lang } = useI18n()
  const en = lang === 'en' && !!term.term_en
  const wrapQ = (s: string) => (quote ? `«${s}»` : s)
  return (
    <span className="play-term">
      <bdi lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>{wrapQ(en ? term.term_en! : term.term)}</bdi>
      {en && <bdi className="play-term-ar" lang="ar" dir="rtl">{term.term}</bdi>}
    </span>
  )
}

function Prompt({ q }: { q: Q }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  if (q.kind === 'headline') {
    const quiz = q.s.quiz!
    const en = lang === 'en' && !!quiz.headline_en
    return (
      <>
        <p className="small muted" id="play-h">{t('guessSub')}</p>
        <p className="play-h" lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>«{en ? quiz.headline_en : quiz.headline}»</p>
      </>
    )
  }
  if (q.kind === 'who') {
    return (
      <>
        <p className="small muted" id="play-h">{t('qWho')}</p>
        <p className="play-concept">{pick(q.wc as unknown as Rec, 'concept')}</p>
        <p className="play-h play-word"><TermText term={q.term!} quote /></p>
      </>
    )
  }
  if (q.kind === 'which') {
    return (
      <>
        <p className="small muted" id="play-h">{t('qWhich', { c: names.camp(q.camp!) })}</p>
        <p className="play-h">{pick(q.wc as unknown as Rec, 'concept')}</p>
        <p className="row gap6 center play-who"><CampDot id={q.camp!} size={12} />{names.camp(q.camp!)}</p>
      </>
    )
  }
  return (
    <>
      <p className="small muted" id="play-h">{t('qFrame')}</p>
      <p className="play-h play-frame">{pick(q.art as unknown as Rec, 'framing')}</p>
    </>
  )
}

/** What the data says, shown after every answer. */
function Reveal({ q }: { q: Q }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  if (q.kind === 'headline' || q.kind === 'frame') {
    const outlet = q.kind === 'headline' ? q.s.quiz!.outlet_id : q.art!.outlet_id
    const why = q.kind === 'headline' ? pick(q.s.quiz as unknown as Rec, 'why') : ''
    const title = q.kind === 'frame' ? (lang === 'en' && q.art!.title_en ? q.art!.title_en : q.art!.title) : ''
    return (
      <>
        <p className="row gap8 center wrap">
          <OutletLogo id={outlet} size={20} />
          {t('guessAnswer', { c: names.camp(q.correct), o: names.outlet(outlet) })}
        </p>
        {title && <p className="small" lang={lang === 'en' && q.art!.title_en ? 'en' : 'ar'}>«{title}»</p>}
        {why && <p className="small">{why}</p>}
      </>
    )
  }
  return (
    <div className="stack gap6">
      <p className="small muted">{t('playHowSaid')}</p>
      <ul className="play-terms">
        {q.wc!.terms.map((term, i) => {
          const hit = q.kind === 'which' ? `t${i}` === q.correct : term === q.term
          return (
            <li key={i} className={hit ? 'hit' : ''}>
              <TermText term={term} quote />
              <span className="play-term-camps">
                {term.camps.map((c) => (
                  <span key={c} className="row gap6 center"><CampDot id={c} />{names.camp(c)}</span>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** A short burst of camp-coloured confetti for a right answer. Skipped for people who prefer less motion (CSS). */
function Burst() {
  const pieces = useMemo(() => {
    const cols = ['#0E9480', '#BFA0FF', '#D66A2C', '#2B6FCF', '#DCAA22', '#F070AA', '#10E0D8']
    return Array.from({ length: 18 }, (_, i) => ({
      c: cols[i % cols.length],
      x: Math.cos((i / 18) * Math.PI * 2) * (60 + Math.random() * 60),
      y: Math.sin((i / 18) * Math.PI * 2) * (40 + Math.random() * 50) - 20,
      r: Math.random() * 360,
    }))
  }, [])
  return (
    <div className="burst" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} style={{ background: p.c, ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px`, ['--r' as string]: `${p.r}deg` }} />
      ))}
    </div>
  )
}

function Results({ qs, answers, mode, sound, again, lobby }: { qs: Q[]; answers: Answer[]; mode: Mode; sound: boolean; again: () => void; lobby: () => void }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const right = answers.filter((a) => a.ok).length
  const score = answers.reduce((a, x) => a + x.pts, 0)
  let best = 0, run = 0
  for (const a of answers) { run = a.ok ? run + 1 : 0; best = Math.max(best, run) }
  const [prev] = useState(readStore)
  const [id] = useState(() => Date.now())
  const record = score > prev.best && prev.played > 0
  const rounds = useMemo(() => {
    const me: Round = { id, score, r: right, n: qs.length, mode, at: new Date(id).toISOString() }
    return [...prev.rounds.filter((x) => x.id !== id), me].sort((a, b) => b.score - a.score || b.id - a.id).slice(0, 20)
  }, [prev, id, score, right, qs.length, mode])
  useEffect(() => {
    // Built from the snapshot taken on arrival, so running twice writes the same thing.
    writeStore({ best: Math.max(prev.best, score), bestStreak: Math.max(prev.bestStreak, best), played: prev.played + 1, rounds })
  }, [prev, score, best, rounds])
  const ratio = right / qs.length
  useEffect(() => {
    if (sound && (record || ratio >= 0.6)) sfx.fanfare()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const title = ratio >= 0.85 ? 'playRank1' : ratio >= 0.6 ? 'playRank2' : ratio >= 0.3 ? 'playRank3' : 'playRank4'
  const marks: Mark[] = answers.map((a) => (a.ok ? 'ok' : a.pick === null ? 'late' : 'no'))
  const grid = marks.map((m) => (m === 'ok' ? '🟩' : m === 'no' ? '🟥' : '⬜')).join('')
  const modeLabel = t(MODES.find((m) => m.id === mode)!.title)

  // The picture to share, drawn once.
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    let url = ''
    let alive = true
    drawScoreCard({
      lang,
      brand: 'خلف الخبر · Behind the News',
      mode: modeLabel,
      scored: t('playScored'),
      big: `${right}/${qs.length}`,
      line: t('playCardLine'),
      pts: `${t('playPts', { n: score })} · ${t(title)}`,
      cta: t('playCardCta'),
      site: 'behindthenews.org',
      marks,
      colors: meta.file.camps.map((c) => campColor(c.id)),
    }).then((blob) => {
      if (!blob || !alive) return
      url = URL.createObjectURL(blob)
      setCard({ blob, url })
    })
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  const [msg, setMsg] = useState('')
  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(''), 1800)
  }
  const text = `${t('playShareText', { r: right, n: qs.length, s: score })}\n${grid}`
  const share = async () => {
    const url = shareLink.play()
    if (card) {
      const file = new File([card.blob], 'behind-the-news-score.png', { type: 'image/png' })
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: t('playTitle'), text: `${text}\n${url}` })
          return
        }
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return
      }
    }
    const r = await shareOrCopy({ url, title: t('playTitle'), text })
    if (r === 'copied') flash(t('linkCopied'))
  }
  const save = () => {
    if (!card) return
    const a = document.createElement('a')
    a.href = card.url
    a.download = 'behind-the-news-score.png'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const podium = rounds.slice(0, 3)
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium.length === 2 ? [podium[1], podium[0]] : podium
  const dfmt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'short' })
  const short = (s: string, k = 90) => (s.length > k ? `${s.slice(0, k - 1).trimEnd()}…` : s)
  const what = (q: Q) => {
    if (q.kind === 'headline') return (lang === 'en' && q.s.quiz!.headline_en) || q.s.quiz!.headline
    if (q.kind === 'frame') return short(pick(q.art as unknown as Rec, 'framing'))
    const term = q.kind === 'who' ? q.term! : q.wc!.terms[Number(q.correct.slice(1))]
    return `${pick(q.wc as unknown as Rec, 'concept')}: «${(lang === 'en' && term.term_en) || term.term}»`
  }

  return (
    <div className="play stack gap16">
      <section className="play-card play-end" aria-labelledby="play-end-h">
        {record && <Burst />}
        <p className="play-kicker">{modeLabel}</p>
        <h1 id="play-end-h" className="play-rank">{t(title)}</h1>
        <p className="play-big num">{score}</p>
        <p className="muted">{t('playSummary', { r: right, n: qs.length, k: best })}</p>
        {record && <p className="play-record">{t('playRecord')}</p>}
        {!record && prev.best > 0 && <p className="small muted num">{t('playBest', { n: Math.max(prev.best, score) })}</p>}
        <p className="play-grid" aria-hidden="true">{grid}</p>
        {card && <img className="play-cardimg" src={card.url} alt={t('playCardAlt', { r: right, n: qs.length })} width={1080} height={1350} />}
        <div className="row gap8 wrap play-actions center-x">
          <button type="button" className="btn primary" onClick={share}>{msg || t('playShare')}</button>
          {card && <button type="button" className="btn ghost" onClick={save}>{t('playSaveCard')}</button>}
          <button type="button" className="btn ghost" onClick={again}>{t('playAgain')}</button>
          <button type="button" className="btn ghost" onClick={lobby}>{t('playModes')}</button>
        </div>
      </section>

      {podium.length > 0 && (
        <section className="card stack gap8 play-pod" aria-labelledby="play-pod">
          <h2 id="play-pod" className="h3">{t('playPodium')}</h2>
          <ol className="play-podium">
            {order.map((r) => {
              const place = podium.indexOf(r) + 1
              return (
                <li key={r.id} className={`p${place}${r.id === id ? ' me' : ''}`}>
                  <span className="play-pod-score num">{r.score}</span>
                  <span className="small muted num">{r.r}/{r.n} · {dfmt.format(new Date(r.at))}</span>
                  {r.id === id && <span className="play-chip">{t('playThisRound')}</span>}
                  <span className="play-pod-step num" aria-label={`#${place}`}>{place}</span>
                </li>
              )
            })}
          </ol>
          <p className="small muted">{t('playPodiumNote')}</p>
        </section>
      )}

      <section className="stack gap8" aria-labelledby="play-rev">
        <h2 id="play-rev" className="h3">{t('playReview')}</h2>
        <ol className="play-list">
          {qs.map((q, i) => {
            const a = answers[i]
            return (
              <li key={i} className={a?.ok ? 'ok' : 'no'}>
                <span className="play-mark" aria-label={a?.ok ? t('guessRight') : a?.pick === null ? t('playTimeUp') : t('guessWrong')}>{a?.ok ? '✓' : '✕'}</span>
                <span className="stack gap4">
                  <span className="small muted">{t(KIND_LABEL[q.kind])} · {q.kind === 'which' ? names.camp(q.camp!) : names.camp(q.correct)}</span>
                  <a href={href.story(q.s.id)}>{what(q)}</a>
                </span>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
