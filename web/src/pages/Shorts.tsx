import { useEffect, useMemo, useRef, useState } from 'react'
import { loadBriefings, loadStories, loadStory, mergedTarget, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href } from '../router'
import { shareLink, shareOrCopy } from '../share'
import { prefs, usePrefs } from '../store'
import { byCoverage } from '../topics'
import type { StoryDetail, StorySummary } from '../types'
import { useBriefings } from '../components/briefing'
import { ShortsDetailBody, detailNav, detailTitle, pickShort, useStoryCards } from '../components/shortsParts'
import { Status } from '../components/ui'

type Rec = Record<string, unknown>

/**
 * Shorts: a full-screen, swipeable feed, separate from the rest of the app. Up and down moves between
 * stories (scroll snapping, so it is plain scrolling underneath and works with a mouse wheel, keyboard and
 * screen readers); left and right moves through one story's cards. In Arabic the card row runs right to
 * left, like the page. A card's "See more" opens its detail view at #/shorts/<id>/<card>, over the feed.
 */
export function Shorts({ startId, card }: { startId?: string; card?: string }) {
  const st = useLoad(loadStories, 'stories')
  // Wait for the briefing list too, so the order (stories with a video first) never shifts under the reader.
  const bl = useLoad(loadBriefings, 'briefings')
  const briefings = useBriefings()
  const order = useMemo(() => {
    if (st.status !== 'ready') return []
    const all = [...st.data.stories, ...(st.data.pinned || [])]
    const rank = (id: string) => {
      const b = briefings.find((x) => x.story_id === id)
      return b ? (pickShort(b, 'ar') ? 2 : 1) : 0
    }
    return [...all].sort((a, b) => rank(b.id) - rank(a.id) || byCoverage(a, b))
  }, [st, briefings])
  // A link to a story folded into another one opens that story instead.
  const moved = st.status === 'ready' && startId ? mergedTarget(st.data, startId) : null
  useEffect(() => {
    if (moved) location.replace(href.shorts(moved, card))
  }, [moved, card])
  if (st.status !== 'ready') return <Status kind={st.status} />
  if (bl.status === 'loading' || moved) return <Status kind="loading" />
  return (
    <>
      <ShortsList stories={order} startId={startId} />
      {startId && card && detailTitle(card) && <ShortsDetail key={`${startId}/${card}`} id={startId} card={card} />}
    </>
  )
}

function ShortsList({ stories, startId }: { stories: StorySummary[]; startId?: string }) {
  const { t, lang, setLang } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(() => Math.max(0, stories.findIndex((s) => s.id === startId)))

  // Which story fills the screen.
  useEffect(() => {
    const root = box.current
    if (!root) return
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('.fs').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [stories.length])

  // Open at the linked story, also when a link to another story is followed while Shorts is open.
  useEffect(() => {
    const i = stories.findIndex((s) => s.id === startId)
    if (i < 0) return
    setActive(i)
    box.current?.querySelector<HTMLElement>(`.fs[data-i="${i}"]`)?.scrollIntoView({ block: 'start' })
  }, [startId, stories])
  // Keep the address pointing at the story on screen so it can be shared (not while a detail view is open).
  useEffect(() => {
    const s = stories[active]
    if (s && !/^#\/shorts\/[^/]+\/./.test(location.hash)) history.replaceState(null, '', href.shorts(s.id))
  }, [active, stories])

  const go = (d: number) => box.current?.querySelector<HTMLElement>(`.fs[data-i="${active + d}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  const swipeCards = (d: number) => {
    const track = box.current?.querySelector<HTMLElement>(`.fs[data-i="${active}"] .fs-track`)
    if (track) track.scrollBy({ left: d * track.clientWidth * (lang === 'ar' ? -1 : 1), behavior: 'smooth' })
  }
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return
    const next = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight'
    const prev = lang === 'ar' ? 'ArrowRight' : 'ArrowLeft'
    if (e.key === 'ArrowDown' || e.key === 'PageDown') go(1)
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') go(-1)
    else if (e.key === next) swipeCards(1)
    else if (e.key === prev) swipeCards(-1)
    else return
    e.preventDefault()
  }

  return (
    <div className="shorts-wrap">
      <div className="shorts-bar">
        <a href={href.home} className="shorts-home" aria-label={t('briefing')}>
          <BackIcon />
        </a>
        <span className="shorts-title">{t('shortsTitle')}</span>
        <LangButton lang={lang} setLang={setLang} />
      </div>
      <div className="swipe" ref={box} tabIndex={0} onKeyDown={onKey} aria-label={t('shortsTitle')}>
        {stories.map((s, i) => (
          <ShortStory key={s.id} s={s} i={i} near={Math.abs(i - active) <= 1} on={i === active} next={stories[i + 1]} onNext={() => go(1)} />
        ))}
      </div>
      <div className="shorts-steps" aria-hidden="true">
        <button type="button" tabIndex={-1} onClick={() => go(-1)} disabled={active === 0}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 15l6-6 6 6" /></svg>
        </button>
        <button type="button" tabIndex={-1} onClick={() => go(1)} disabled={active >= stories.length - 1}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
    </div>
  )
}

const BackIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flip-rtl"><path d="M15 6l-6 6 6 6" /></svg>
)

function LangButton({ lang, setLang }: { lang: string; setLang: (l: 'ar' | 'en') => void }) {
  return (
    <button type="button" className="shorts-lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} lang={lang === 'ar' ? 'en' : 'ar'}>
      {lang === 'ar' ? 'EN' : 'ع'}
    </button>
  )
}

function ShortStory({ s, i, near, on, next, onNext }: { s: StorySummary; i: number; near: boolean; on: boolean; next?: StorySummary; onNext: () => void }) {
  const { t, pick } = useI18n()
  // Load a story's details only when it is on screen or next to it; keep them once loaded.
  const [seen, setSeen] = useState(near)
  useEffect(() => {
    if (near) setSeen(true)
  }, [near])
  return (
    <section className={`fs${on ? ' on' : ''}`} data-i={i} aria-label={pick(s as unknown as Rec, 'headline')}>
      {seen ? <ShortStoryBody id={s.id} on={on} /> : <div className="fs-wait" />}
      {next && (
        <button type="button" className="fs-next" onClick={onNext}>
          <span className="fs-next-k">{t('nextStory')}</span>
          <span className="fs-next-h">{pick(next as unknown as Rec, 'headline')}</span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      )}
    </section>
  )
}

function ShortStoryBody({ id, on }: { id: string; on: boolean }) {
  const st = useLoad(() => loadStory(id), `story:${id}`)
  const briefing = useBriefings().find((b) => b.story_id === id)
  if (st.status !== 'ready') return <div className="fs-wait" />
  return <ShortCards s={st.data} briefing={briefing} on={on} />
}

function ShortCards({ s, briefing, on }: { s: StoryDetail; briefing: Parameters<typeof useStoryCards>[1]; on: boolean }) {
  const { t, lang } = useI18n()
  const p = usePrefs()
  const track = useRef<HTMLDivElement>(null)
  const [card, setCard] = useState(0)
  const [copied, setCopied] = useState(false)
  const cards = useStoryCards(s, briefing)

  useEffect(() => {
    const root = track.current
    if (!root) return
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setCard(Number((e.target as HTMLElement).dataset.c))),
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('.fc-slot').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [cards.length])

  useEffect(() => {
    if (on) prefs.visit(s.id)
  }, [on, s.id])

  const saved = p.saved.includes(s.id)
  const share = async () => {
    // The share page shows this story's own preview, then opens it here in Shorts.
    const headline = ((s as unknown as Record<string, string>)[`headline_${lang}`] || s.headline_ar || s.headline_en) as string
    const r = await shareOrCopy({ url: shareLink.short(s.id, lang), title: headline, text: t('shareStoryText', { h: headline }) })
    if (r === 'copied') {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }
  const goTo = (n: number) => track.current?.querySelector<HTMLElement>(`.fc-slot[data-c="${n}"]`)?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' })

  return (
    <>
      <div className="fs-dots" role="tablist" aria-label={t('swipeHint')}>
        {cards.map((c, n) => (
          <button key={c.key} type="button" role="tab" aria-selected={n === card} className={n === card ? 'on' : n < card ? 'past' : ''} onClick={() => goTo(n)} aria-label={`${n + 1} / ${cards.length}`} />
        ))}
      </div>
      <div className="fs-track" ref={track}>
        {cards.map((c, n) => (
          <div key={c.key} className={`fc-slot${on && n === card ? ' in' : ''}`} data-c={n}>
            {c.node}
          </div>
        ))}
      </div>
      {card === 0 && cards.length > 1 && <p className="fs-hint" aria-hidden="true">{t('swipeHint')}</p>}
      <div className="fs-rail">
        <button type="button" className={`rail-btn${saved ? ' on' : ''}`} aria-pressed={saved} onClick={() => prefs.toggleSaved(s.id)}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
          <span>{saved ? t('savedShort') : t('saveShort')}</span>
        </button>
        <button type="button" className="rail-btn" onClick={share}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" /></svg>
          <span>{copied ? t('linkCopied') : t('share')}</span>
        </button>
        <a className="rail-btn" href={href.story(s.id)}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" /></svg>
          <span>{t('openShort')}</span>
        </a>
      </div>
    </>
  )
}

/** The expanded analysis behind one card, full screen over the feed. Back returns to the same card. */
function ShortsDetail({ id, card }: { id: string; card: string }) {
  const { t, pick, lang, setLang } = useI18n()
  const st = useLoad(() => loadStory(id), `story:${id}`)
  const box = useRef<HTMLDivElement>(null)
  const title = detailTitle(card)!
  // Opened with "See more" from the feed (Back can simply go back), or from a link (Back opens the feed).
  const [fromFeed] = useState(() => {
    const f = detailNav.fromFeed
    detailNav.fromFeed = false
    return f
  })

  // Pause the feed's video underneath; resume the one on screen when the reader comes back.
  useEffect(() => {
    document.querySelectorAll<HTMLVideoElement>('.swipe video').forEach((v) => v.pause())
    box.current?.focus()
    return () => {
      const v = document.querySelector<HTMLVideoElement>('.swipe .fs.on .fc-slot.in video')
      v?.play().catch(() => {})
    }
  }, [id, card])

  const back = () => {
    // Back to the feed entry this view was opened from, else (a shared link) to the story in the feed.
    if (fromFeed) history.back()
    else location.hash = href.shorts(id)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      back()
    }
  }

  return (
    <div className="shorts-detail" role="dialog" aria-modal="true" aria-labelledby="sd-title" ref={box} tabIndex={-1} onKeyDown={onKey}>
      <div className="shorts-bar sd-bar">
        <button type="button" className="shorts-home" onClick={back} aria-label={t('shortsBack')}>
          <BackIcon />
        </button>
        <span className="shorts-title" id="sd-title">{t(title)}</span>
        <LangButton lang={lang} setLang={setLang} />
      </div>
      <div className="sd-body">
        {st.status === 'ready' ? (
          <>
            <p className="sd-story">{pick(st.data as unknown as Rec, 'headline')}</p>
            <ShortsDetailBody s={st.data} card={card} />
            <a className="fc-cta sd-cta" href={href.story(id)}>{t('openFull')}</a>
          </>
        ) : (
          <Status kind={st.status === 'error' ? 'notfound' : 'loading'} />
        )}
      </div>
    </div>
  )
}
