import { useRef, useState } from 'react'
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

export function BriefingPlayer({ b, story }: { b: Briefing; story: StorySummary }) {
  const { t, lang, pick } = useI18n()
  const asOf = useAsOf()
  const [started, setStarted] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const v = pickVideo(b, lang)
  if (!v) return null
  const start = () => {
    setStarted(true)
    requestAnimationFrame(() => video.current?.play().catch(() => {}))
  }
  return (
    <section className="bp" aria-labelledby="bp-h">
      <div className="bp-head">
        <h2 id="bp-h" className="bp-title"><span className="bp-icon"><PlayIcon size={14} /></span>{t('watchBriefing')}</h2>
        <span className="small muted">
          {t('briefingAsOf', { d: asOf(b.as_of) })}
          {b.duration_s ? <> · <span className="num">{fmtDur(b.duration_s)}</span></> : null}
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
          preload="none"
          poster={b.poster ? asset(b.poster) : undefined}
          lang={v.lang}
        >
          <source src={asset(v.src)} type="video/mp4" />
          {v.captions && <track kind="captions" src={asset(v.captions)} srcLang={v.lang} label={v.lang === 'ar' ? 'العربية' : 'English'} />}
        </video>
        {!started && (
          // Our own poster: the briefing's poster, else the story's cover (outlet photos are loaded with no referrer).
          <button type="button" className="bp-cover" onClick={start} aria-label={t('playBriefing', { h: pick(story as unknown as Rec, 'headline') })}>
            {!b.poster && <StoryArt story={story} className="bp-art" watermark={false} />}
            <span className="vb-play big"><PlayIcon size={34} /></span>
            {b.duration_s ? <span className="vb-dur">{fmtDur(b.duration_s)}</span> : null}
          </button>
        )}
      </div>
    </section>
  )
}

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
          const dur = b.duration_s ? fmtDur(b.duration_s) : ''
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
