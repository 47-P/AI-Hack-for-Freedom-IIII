import { useState, type CSSProperties, type ReactNode } from 'react'
import { campColor } from '../camps'
import { useI18n } from '../i18n'
import { useNames } from '../meta'
import type { StorySummary } from '../types'
import { coverageEntries, storyTags } from './ui'

function hash(s: string) {
  let h = 2166136261
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return h
}

export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** Background layers built from a coverage split: one soft light per camp, sized by its share. */
export function coverageGradient(seed: string, coverage: Record<string, number>) {
  const entries = coverageEntries(coverage).slice(0, 6)
  const total = entries.reduce((n, [, v]) => n + v, 0) || 1
  const layers = entries.map(([c, n], i) => {
    const h = hash(seed + c)
    const x = 8 + (h % 84)
    const y = 10 + ((h >>> 8) % 80)
    const r = 30 + 48 * Math.sqrt(n / total) - i * 2
    return `radial-gradient(circle at ${x}% ${y}%, ${rgba(campColor(c), 0.9)} 0%, ${rgba(campColor(c), 0.35)} ${r * 0.45}%, ${rgba(campColor(c), 0)} ${r}%)`
  })
  return [...layers, 'linear-gradient(140deg, #23262c, #0f1013)'].join(', ')
}

/**
 * Cover art made from the story's own data instead of a photo: each camp that covered it
 * is a light whose size is its share of the coverage. No outlet images, no third-party requests.
 */
export function StoryArt({
  story,
  className = '',
  watermark = true,
  animate = false,
  children,
}: {
  story: StorySummary
  className?: string
  watermark?: boolean
  animate?: boolean
  children?: ReactNode
}) {
  const { lang } = useI18n()
  const [broken, setBroken] = useState(false)
  const [ready, setReady] = useState(false)
  const tag = storyTags(story, lang)[0]?.label
  const style: CSSProperties = { backgroundImage: coverageGradient(story.id, story.coverage) }
  const photo = story.image?.url && !broken ? story.image : null
  // The generated art is always drawn; a photo fades in over it once it has loaded,
  // so a slow or blocked image never leaves a black box.
  return (
    <div className={`art ${className}${photo && ready ? ' has-photo' : ''}`}>
      <div className={`art-light${animate ? ' drift' : ''}`} style={style} />
      <div className="art-grain" />
      {!(photo && ready) && (
        <>
          <CoverageRing seed={story.id} coverage={story.coverage} />
          {watermark && tag && <span className="art-mark" aria-hidden="true">{tag}</span>}
        </>
      )}
      {photo && (
        <img
          className={`art-photo${animate ? ' zoom' : ''}${ready ? ' ready' : ''}`}
          src={photo.url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => (e.currentTarget.naturalWidth > 0 ? setReady(true) : setBroken(true))}
          onError={() => setBroken(true)}
        />
      )}
      {photo && ready && <div className="photo-shade" />}
      {children}
      {photo && ready && <PhotoCredit outlet={photo.outlet_id} url={photo.article_url} />}
    </div>
  )
}

/** A crisp ring of the coverage split, so the art reads as a designed emblem rather than a blur. */
function CoverageRing({ seed, coverage }: { seed: string; coverage: Record<string, number> }) {
  const entries = coverageEntries(coverage)
  const total = entries.reduce((n, [, v]) => n + v, 0) || 1
  const h = hash(seed)
  const cx = 96 + (h % 30)
  const cy = 42 + ((h >>> 5) % 16)
  const r = 30
  const C = 2 * Math.PI * r
  const gap = entries.length > 1 ? 2.2 : 0
  let at = 0
  return (
    <svg className="art-ring" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx={cx} cy={cy} r={r + 9} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.6" />
      <circle cx={cx} cy={cy} r={r - 8} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" />
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        {entries.map(([c, n]) => {
          const len = (n / total) * C
          const el = (
            <circle
              key={c}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={campColor(c)}
              strokeWidth="6"
              strokeDasharray={`${Math.max(0.5, len - gap)} ${C - Math.max(0.5, len - gap)}`}
              strokeDashoffset={-at}
            />
          )
          at += len
          return el
        })}
      </g>
      <circle cx={cx} cy={cy} r="2" fill="rgba(255,255,255,0.6)" />
    </svg>
  )
}

/** Every photo names and links the outlet it came from. */
export function PhotoCredit({ outlet, url }: { outlet: string; url: string }) {
  const { t } = useI18n()
  const names = useNames()
  const text = t('photoBy', { o: names.outlet(outlet) })
  return (
    <a className="credit" href={url} target="_blank" rel="noopener noreferrer" title={text}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
      <span>{text}</span>
    </a>
  )
}
