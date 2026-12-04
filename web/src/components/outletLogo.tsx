import { useState } from 'react'
import { campColor } from '../camps'
import { asset } from '../data'
import { useMeta, useNames } from '../meta'

/**
 * Outlets whose site icon we host in public/logos, taken from each outlet's own website.
 * Any other outlet (or a logo that fails to load) shows its first letter on its camp colour instead.
 */
const LOGOS = new Set([
  'al-ain-news', 'al-alam', 'al-arabiya', 'al-araby-tv-al-araby-al-jadeed', 'al-jazeera-arabic', 'al-masirah',
  'al-mayadeen', 'asharq-al-awsat', 'bbc-news-arabic', 'daraj-media', 'dw-arabic', 'erem-news', 'france-24-arabic',
  'i24news-arabic', 'independent-arabia', 'mada-masr', 'qatar-news-agency', 'raseef22', 'sky-news-arabia',
  'alhurra', 'cnn-arabic', 'al-monitor',
])

/** The outlet's logo on a small white tile; decorative, so the outlet's name must sit beside it. */
export function OutletLogo({ id, size = 18, className = '' }: { id: string; size?: number; className?: string }) {
  const meta = useMeta()
  const names = useNames()
  const [broken, setBroken] = useState(false)
  const style = { width: size, height: size, borderRadius: Math.max(4, Math.round(size * 0.24)) }
  if (LOGOS.has(id) && !broken) {
    return (
      <span className={`ologo ${className}`} style={style} aria-hidden="true">
        <img src={asset(`logos/${id}.png`)} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      </span>
    )
  }
  const initial = names.outlet(id).replace(/^(ال|Al[- ])/i, '').trim().charAt(0)
  return (
    <span
      className={`ologo letter ${className}`}
      style={{ ...style, background: campColor(meta.outlet(id)?.camp || 'unknown'), fontSize: Math.round(size * 0.58) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  )
}
