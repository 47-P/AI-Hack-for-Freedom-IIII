import { useEffect, useState } from 'react'
import type { OutletsFile, StoriesFile, StoryDetail } from './types'
import mockOutlets from './mock/outlets.json'
import { mockStories, mockStory } from './mock/stories'

const BASE = `${import.meta.env.BASE_URL}data/`
const cache = new Map<string, Promise<unknown>>()

// Set once any page falls back to the sample data, so the app can say so.
let usingMock = false
const mockListeners = new Set<() => void>()
function markMock() {
  if (usingMock) return
  usingMock = true
  mockListeners.forEach((f) => f())
}
export function useUsingMock(): boolean {
  const [v, setV] = useState(usingMock)
  useEffect(() => {
    const f = () => setV(true)
    mockListeners.add(f)
    if (usingMock) setV(true)
    return () => void mockListeners.delete(f)
  }, [])
  return v
}

async function getJson<T>(path: string, fallback: () => T | null): Promise<T | null> {
  try {
    const res = await fetch(BASE + path, { cache: 'no-cache' })
    if (!res.ok) throw new Error(String(res.status))
    const type = res.headers.get('content-type') || ''
    if (type.includes('text/html')) throw new Error('not json')
    return (await res.json()) as T
  } catch {
    const fb = fallback()
    if (fb) markMock()
    return fb
  }
}

function load<T>(path: string, fallback: () => T | null): Promise<T | null> {
  if (!cache.has(path)) cache.set(path, getJson<T>(path, fallback))
  return cache.get(path) as Promise<T | null>
}

export const loadOutlets = () => load<OutletsFile>('outlets.json', () => mockOutlets as OutletsFile)
export const loadStories = () => load<StoriesFile>('stories.json', () => mockStories)
export const loadStory = (id: string) =>
  load<StoryDetail>(`stories/${encodeURIComponent(id)}.json`, () => mockStory(id))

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
