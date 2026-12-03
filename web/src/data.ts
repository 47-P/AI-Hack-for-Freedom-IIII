import { useEffect, useState } from 'react'
import type { OutletsFile, StoriesFile, StoryDetail } from './types'
const BASE = `${import.meta.env.BASE_URL}data/`
const cache = new Map<string, Promise<unknown>>()

// Returns null when a file is missing or unreadable; pages show their error state.
// There is deliberately no sample-data fallback, so the site never shows invented stories.
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(BASE + path, { cache: 'no-cache' })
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
export const loadStories = () => load<StoriesFile>('stories.json')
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
