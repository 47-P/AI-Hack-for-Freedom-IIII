import { useEffect, useRef, useState } from 'react'
import { asset, loadBriefings, useLoad } from '../data'
import { useI18n } from '../i18n'
import { href } from '../router'
import type { Briefing, Lang2, StorySummary } from '../types'
import { StoryArt } from './art'

type Rec = Record<string, unknown>

/** Briefings whose video exists in at least one language. Everything is self-hosted: no players or embeds. */
export function useBriefings(): Briefing[] {
  const st = useLoad(loadBriefings, 'briefings')
  if (st.status !== 'ready') return []
  return (st.data.briefings || []).filter((b) => b.videos && Object.values(b.videos).some(Boolean))
}

export function useBriefingIds(): Set<string> {
  return new Set(useBriefings().map((b) => b.story_id))
}

/** The video in the reader's language, or the other one with a note saying so. */
export function pickVideo(b: Briefing, lang: Lang2) {
  const other: Lang2 = lang === 'ar' ? 'en' : 'ar'
  const use = b.videos[lang] ? lang : b.videos[other] ? other : null
  if (!use) return null
  return { lang: use, src: b.videos[use]!, captions: b.captions?.[use], fallback: use !== lang }
}

function useAsOf() {
  const { lang } = useI18n()
  const fmt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (iso: string) => (isNaN(Date.parse(iso)) ? '' : fmt.format(new Date(iso)))
}

const PlayIcon = ({ size = 22 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z" />
  </svg>
)

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Shows the captions track; browsers leave it hidden unless asked. */
function showCaptions(el: HTMLVideoElement | null, on: boolean) {
  const tr = el?.textTracks?.[0]
  if (tr) tr.mode = on ? 'showing' : 'disabled'
}

/**
 * The story's video. It starts by itself, muted with captions on (browsers block autoplay with sound),
 * with a clear "Tap for sound" button. While it plays muted it pauses when scrolled away and resumes when back.
 * If the browser refuses even muted autoplay, or the reader prefers reduced motion, it waits behind a play button.
 */
export function BriefingPlayer({ b, story }: { b: Briefing; story: StorySummary }) {
  const { t, lang, pick } = useI18n()
  const asOf = useAsOf()
  const [started, setStarted] = useState(() => !reducedMotion())
  const [muted, setMuted] = useState(true)
  const video = useRef<HTMLVideoElement>(null)
  const v = pickVideo(b, lang)
  const src = v?.src

  useEffect(() => {
    const el = video.current
    if (!el || !started || !src) return
    // Muted autoplay, captions on. Some browsers (data saver, low power) still refuse: fall back to the play button.
    if (el.muted) {
      showCaptions(el, true)
      el.play().catch((e: DOMException) => e?.name === 'NotAllowedError' && setStarted(false))
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!el.muted) return // once the reader turned the sound on, they are in charge
        if (e.isIntersecting) el.play().catch(() => {})
        else el.pause()
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [started, src])

  if (!v) return null
  const start = () => {
    setStarted(true)
    setMuted(false)
    requestAnimationFrame(() => {
      const el = video.current
      if (!el) return
      el.muted = false
      el.play().catch(() => {})
    })
  }
  const sound = () => {
    const el = video.current
    if (!el) return
    el.muted = !el.muted
    setMuted(el.muted)
    if (!el.muted && el.ended) el.currentTime = 0
    if (el.paused) el.play().catch(() => {})
  }
  return (
    <section className="bp" aria-labelledby="bp-h">
      <div className="bp-head">
        <h2 id="bp-h" className="bp-title"><span className="bp-icon"><PlayIcon size={14} /></span>{t('watchBriefing')}</h2>
        <span className="small muted">
          {t('briefingAsOf', { d: asOf(b.as_of) })}
          {durOf(b, v.lang) ? <> · <span className="num">{fmtDur(durOf(b, v.lang)!)}</span></> : null}
          {v.fallback && <span className="bp-note">{t(v.lang === 'en' ? 'englishOnly' : 'arabicOnly')}</span>}
        </span>
      </div>
      <div className="bp-frame">
        <video
          ref={video}
          key={v.src}
          className="bp-video"
          controls={started}
          playsInline
          muted
          preload={started ? 'auto' : 'none'}
          poster={b.poster ? asset(b.poster) : undefined}
          lang={v.lang}
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        >
          <source src={asset(v.src)} type="video/mp4" />
          {v.captions && <track kind="captions" src={asset(v.captions)} srcLang={v.lang} label={v.lang === 'ar' ? 'العربية' : 'English'} default />}
        </video>
        {started && muted && (
          <button type="button" className="bp-sound" onClick={sound}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9h4l5-4v14l-5-4H4z" />
              <path d="M17 9l4 6M21 9l-4 6" />
            </svg>
            {t('tapSound')}
          </button>
        )}
        {!started && (
          // Our own poster: the briefing's poster, else the story's cover (outlet photos are loaded with no referrer).
          <button type="button" className="bp-cover" onClick={start} aria-label={t('playBriefing', { h: pick(story as unknown as Rec, 'headline') })}>
            {!b.poster && <StoryArt story={{ ...story, image: null }} className="bp-art" watermark={false} />}
            <span className="vb-play big"><PlayIcon size={34} /></span>
            {durOf(b, v.lang) ? <span className="vb-dur">{fmtDur(durOf(b, v.lang)!)}</span> : null}
          </button>
        )}
      </div>
    </section>
  )
}

/** The length of the cut being played: its language's own length when given, else duration_s. */
const durOf = (b: { duration_s?: number; duration_by_lang?: Partial<Record<Lang2, number>> }, lang: Lang2) => b.duration_by_lang?.[lang] ?? b.duration_s

const fmtDur = (secs: number) => {
  const s = Math.round(secs)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Front page: one poster card per finished briefing, each opening its story page at the player. */
export function BriefingRail({ stories }: { stories: StorySummary[] }) {
  const { t, pick, lang } = useI18n()
  const asOf = useAsOf()
  const items = useBriefings()
    .map((b) => ({ b, s: stories.find((x) => x.id === b.story_id), v: null as ReturnType<typeof pickVideo> }))
    .map((x) => ({ ...x, v: pickVideo(x.b, lang) }))
    .filter((x): x is { b: Briefing; s: StorySummary; v: NonNullable<ReturnType<typeof pickVideo>> } => !!x.s && !!x.v)
  if (!items.length) return null
  return (
    <section className="stack gap16" aria-labelledby="vb-h">
      <div>
        <h2 id="vb-h" className="h2">{t('videoBriefings')}</h2>
        <p className="sub">{t('videoBriefingsSub')}</p>
      </div>
      <div className="vb-rail">
        {items.map(({ b, s, v }) => {
          const headline = pick(s as unknown as Rec, 'headline')
          const d = durOf(b, v.lang)
          const dur = d ? fmtDur(d) : ''
          return (
            <article key={b.story_id} className="vb-card">
              <div className="vb-poster">
                {b.poster ? (
                  <img src={asset(b.poster)} alt="" loading="lazy" decoding="async" />
                ) : (
                  <StoryArt story={s} className="vb-art" watermark={false} />
                )}
                <span className="vb-play"><PlayIcon size={26} /></span>
                {dur && <span className="vb-dur">{dur}</span>}
              </div>
              <div className="vb-body">
                <h3 className="row-h">
                  <a href={`${href.story(s.id)}`} className="stretched" aria-label={t('playBriefing', { h: headline })}>{headline}</a>
                </h3>
                <p className="small muted">
                  {t('briefingAsOf', { d: asOf(b.as_of) })}
                  {v.fallback && <span className="bp-note">{t(v.lang === 'en' ? 'englishOnly' : 'arabicOnly')}</span>}
                </p>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function BriefingBadge({ id }: { id: string }) {
  const { t } = useI18n()
  const ids = useBriefingIds()
  if (!ids.has(id)) return null
  return (
    <span className="vb-badge"><PlayIcon size={10} />{t('briefingBadge')}</span>
  )
}
