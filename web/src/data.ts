import { useEffect, useState } from 'react'
import type { BriefingsFile, OutletsFile, StoriesFile, StoryDetail } from './types'
const BASE = `${import.meta.env.BASE_URL}data/`

/** A path from a data file (e.g. "videos/x.mp4"), made relative to where the site is served. */
export const asset = (path: string) => (/^https?:/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`)
const cache = new Map<string, Promise<unknown>>()

// Returns null when a file is missing or unreadable; pages show their error state.
// There is deliberately no sample-data fallback, so the site never shows invented stories.
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path.startsWith('/') || path.startsWith('http') ? path : BASE + path, { cache: 'no-cache' })
    if (!res.ok) return null
    const type = res.headers.get('content-type') || ''
    if (type.includes('text/html')) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

function load<T>(path: string): Promise<T | null> {
  if (!cache.has(path)) cache.set(path, getJson<T>(path))
  return cache.get(path) as Promise<T | null>
}

export const loadOutlets = () => load<OutletsFile>('outlets.json')
/**
 * Stories that a briefing video pins can be older than the collection window. They are moved to
 * `pinned`, so every "last N hours" list and count stays true; the video rail and direct links still reach them.
 */
let storiesP: Promise<StoriesFile | null> | null = null
export const loadStories = () =>
  (storiesP ??= load<StoriesFile>('stories.json').then((f) => {
    if (!f) return f
    const cutoff = Date.parse(f.generated_at) - f.window_hours * 3600_000
    const old = (s: StoriesFile['stories'][number]) => !isNaN(cutoff) && Date.parse(s.last_updated) < cutoff
    return { ...f, stories: f.stories.filter((s) => !old(s)), pinned: f.stories.filter(old) }
  }))
/** Where a story id now lives: a duplicate folded into another story points on to it (following chains). */
export function mergedTarget(f: StoriesFile | null, id: string): string | null {
  const m = f?.merged
  if (!m) return null
  let to = id
  for (let i = 0; i < 5 && m[to] && m[to] !== to; i++) to = m[to]
  return to === id ? null : to
}
export const loadBriefings = () => load<BriefingsFile>(`${import.meta.env.BASE_URL}videos/briefings.json`)
export const loadStory = (id: string) => load<StoryDetail>(`stories/${encodeURIComponent(id)}.json`)

export type Loadable<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T }

export function useLoad<T>(fn: () => Promise<T | null>, key: string): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    fn().then(
      (data) => alive && setState(data ? { status: 'ready', data } : { status: 'error' }),
      () => alive && setState({ status: 'error' }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}
