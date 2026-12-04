import { useEffect, useMemo, useRef, useState } from 'react'
import { campColor } from '../camps'
import { loadStories, loadStory } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { href } from '../router'
import { shareLink, shareOrCopy } from '../share'
import { byCoverage } from '../topics'
import type { StoryDetail } from '../types'
import { CampDot, Status } from '../components/ui'
import { OutletLogo } from '../components/outletLogo'

/**
 * Guess the camp: a quick round of real headlines from the last 48 hours. Each one comes from an outlet in our sample;
 * the player guesses which camp it belongs to. Faster answers and streaks score more, but there is no time limit.
 * The score stays on the device. The point is noticing framing, not catching anyone out: every answer links to the
 * story, where every side's version sits side by side.
 */

type Rec = Record<string, unknown>
const ROUND = 7
const BONUS_SECS = 15
const KEY = 'btn-play-v1'

type Q = { s: StoryDetail }
type Answer = { pick: string; ok: boolean; pts: number }

const readBest = (): { best: number; bestStreak: number; played: number } => {
  try {
    return { best: 0, bestStreak: 0, played: 0, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return { best: 0, bestStreak: 0, played: 0 }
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

function usePool() {
  const [pool, setPool] = useState<Q[] | null | 'error'>(null)
  useEffect(() => {
    let alive = true
    loadStories().then(async (f) => {
      if (!f) return alive && setPool('error')
      const top = [...f.stories].sort(byCoverage).slice(0, 14)
      const ds = await Promise.all(top.map((s) => loadStory(s.id)))
      if (alive) setPool(ds.filter((d): d is StoryDetail => !!d?.quiz).map((s) => ({ s })))
    })
    return () => {
      alive = false
    }
  }, [])
  return pool
}

export function Play() {
  const pool = usePool()
  const [round, setRound] = useState(0) // bumping it starts a new shuffled round
  const qs = useMemo(() => (Array.isArray(pool) ? shuffle(pool).slice(0, ROUND) : []), [pool, round])
  if (pool === null) return <Status kind="loading" />
  if (pool === 'error') return <Status kind="error" />
  if (!qs.length) return <Status kind="notfound" />
  return <Game key={round} qs={qs} again={() => setRound((r) => r + 1)} />
}

function Game({ qs, again }: { qs: Q[]; again: () => void }) {
  const { t, lang, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const camps = meta.file.camps.map((c) => c.id)
  const [n, setN] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [shake, setShake] = useState(false)
  const t0 = useRef(performance.now())
  const [left, setLeft] = useState(1)
  const done = n >= qs.length
  const cur = qs[Math.min(n, qs.length - 1)]
  const q = cur.s.quiz!
  const ans = answers[n]
  const streak = (() => {
    let k = 0
    for (let i = answers.length - 1; i >= 0 && answers[i].ok; i--) k++
    return k
  })()
  const score = answers.reduce((a, x) => a + x.pts, 0)

  // The bonus bar: shrinks over 15 seconds; it only changes the points, never ends the question.
  useEffect(() => {
    t0.current = performance.now()
    setLeft(1)
    if (ans) return
    let raf = 0
    const tick = () => {
      const k = Math.max(0, 1 - (performance.now() - t0.current) / (BONUS_SECS * 1000))
      setLeft(k)
      if (k > 0) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n])

  const choose = (c: string) => {
    if (ans) return
    const ok = c === q.camp
    const k = Math.max(0, 1 - (performance.now() - t0.current) / (BONUS_SECS * 1000))
    const pts = ok ? 100 + Math.round(50 * k) + streak * 20 : 0
    setAnswers((a) => [...a, { pick: c, ok, pts }])
    try { navigator.vibrate?.(ok ? 25 : [40, 60, 40]) } catch { /* not supported */ }
    if (!ok) {
      setShake(true)
      setTimeout(() => setShake(false), 450)
    }
  }

  if (done) return <Results qs={qs} answers={answers} again={again} />

  const en = lang === 'en' && !!q.headline_en
  const why = pick(q as unknown as Rec, 'why')
  const last = n === qs.length - 1
  return (
    <div className="play stack gap16">
      <header className="play-top">
        <div className="play-meta">
          <span className="play-kicker">{t('guessCamp')}</span>
          <span className="num">{t('playQ', { n: n + 1, of: qs.length })}</span>
        </div>
        <div className="play-stats" aria-live="polite">
          <span className={`play-streak${streak >= 2 ? ' hot' : ''}`} title={t('playStreak')}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 1.8 1 3 2.5 3.5C11 9 11.5 5 12 2z" /></svg>
            <span className="num">{streak}</span>
            <span className="sr-only">{t('playStreak')}</span>
          </span>
          <span className="play-score num">{t('playPts', { n: score })}</span>
        </div>
        <div className="play-steps" aria-hidden="true">
          {qs.map((_, i) => (
            <span key={i} className={answers[i] ? (answers[i].ok ? 'ok' : 'no') : i === n ? 'now' : ''} />
          ))}
        </div>
      </header>

      <section className={`play-card${shake ? ' shake' : ''}${ans?.ok ? ' won' : ''}`} aria-labelledby="play-h">
        <p className="small muted" id="play-h">{t('guessSub')}</p>
        <p className="play-h" lang={en ? 'en' : 'ar'} dir={en ? 'ltr' : 'rtl'}>«{en ? q.headline_en : q.headline}»</p>
        {!ans && (
          <div className="play-bonus" aria-hidden="true">
            <span style={{ transform: `scaleX(${left})` }} />
          </div>
        )}
        <div className="quiz-opts play-opts" role="group" aria-label={t('guessCamp')}>
          {camps.map((c) => {
            const st = ans ? (c === q.camp ? ' right' : c === ans.pick ? ' wrong' : ' faded') : ''
            return (
              <button key={c} type="button" className={`quiz-opt${st}`} onClick={() => choose(c)} disabled={!!ans} style={{ ['--c' as string]: campColor(c) }}>
                <CampDot id={c} />
                {names.camp(c)}
              </button>
            )
          })}
        </div>
        {ans?.ok && <Burst />}
        {ans && (
          <div className="quiz-reveal play-reveal" role="status">
            <p className="fc-big">
              {ans.ok ? t('guessRight') : t('guessWrong')}
              {ans.ok && <span className="play-plus num"> +{ans.pts}</span>}
            </p>
            <p className="row gap8 center wrap">
              <OutletLogo id={q.outlet_id} size={20} />
              {t('guessAnswer', { c: names.camp(q.camp), o: names.outlet(q.outlet_id) })}
            </p>
            {why && <p className="small">{why}</p>}
            <div className="row gap8 wrap play-actions">
              <button type="button" className="btn primary" onClick={() => setN((i) => i + 1)} autoFocus>
                {last ? t('playSeeScore') : t('playNext')}
              </button>
              <a className="btn ghost" href={href.story(cur.s.id)}>{t('playEverySide')}</a>
            </div>
          </div>
        )}
      </section>
      <p className="small muted">{t('playHow', { s: BONUS_SECS })}</p>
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

function Results({ qs, answers, again }: { qs: Q[]; answers: Answer[]; again: () => void }) {
  const { t, lang } = useI18n()
  const right = answers.filter((a) => a.ok).length
  const score = answers.reduce((a, x) => a + x.pts, 0)
  let best = 0, run = 0
  for (const a of answers) { run = a.ok ? run + 1 : 0; best = Math.max(best, run) }
  const [prev] = useState(readBest)
  const record = score > prev.best
  const [msg, setMsg] = useState('')
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ best: Math.max(prev.best, score), bestStreak: Math.max(prev.bestStreak, best), played: prev.played + 1 }))
    } catch { /* private mode */ }
  }, [prev, score, best])
  const ratio = right / qs.length
  const title = ratio >= 0.85 ? 'playRank1' : ratio >= 0.6 ? 'playRank2' : ratio >= 0.3 ? 'playRank3' : 'playRank4'
  const grid = answers.map((a) => (a.ok ? '🟩' : '🟥')).join('')
  const share = async () => {
    const r = await shareOrCopy({
      url: shareLink.play(),
      title: t('guessCamp'),
      text: `${t('playShareText', { r: right, n: qs.length, s: score })}\n${grid}`,
    })
    if (r === 'copied') {
      setMsg(t('linkCopied'))
      setTimeout(() => setMsg(''), 1800)
    }
  }
  return (
    <div className="play stack gap16">
      <section className="play-card play-end" aria-labelledby="play-end-h">
        {record && prev.played > 0 && <Burst />}
        <p className="play-kicker">{t('guessCamp')}</p>
        <h1 id="play-end-h" className="play-rank">{t(title)}</h1>
        <p className="play-big num">{score}</p>
        <p className="muted">{t('playSummary', { r: right, n: qs.length, k: best })}</p>
        {record && prev.played > 0 && <p className="play-record">{t('playRecord')}</p>}
        {!record && prev.best > 0 && <p className="small muted num">{t('playBest', { n: prev.best })}</p>}
        <p className="play-grid" aria-hidden="true">{grid}</p>
        <div className="row gap8 wrap play-actions center-x">
          <button type="button" className="btn primary" onClick={share}>{msg || t('playShare')}</button>
          <button type="button" className="btn ghost" onClick={again}>{t('playAgain')}</button>
        </div>
      </section>
      <section className="stack gap8" aria-labelledby="play-rev">
        <h2 id="play-rev" className="h3">{t('playReview')}</h2>
        <ol className="play-list">
          {qs.map(({ s }, i) => {
            const a = answers[i]
            const head = ((s as unknown as Rec)[`headline_${lang}`] as string) || s.headline_ar
            return (
              <li key={s.id} className={a?.ok ? 'ok' : 'no'}>
                <span className="play-mark" aria-label={a?.ok ? t('guessRight') : t('guessWrong')}>{a?.ok ? '✓' : '✕'}</span>
                <a href={href.story(s.id)}>{head}</a>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
