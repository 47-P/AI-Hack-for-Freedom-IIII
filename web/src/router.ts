import { useEffect, useState } from 'react'

// Hash routing works on any static host without rewrites.
export type Tab = 'latest' | 'blindspots' | 'foryou'
export type Route =
  | { page: 'briefing'; tab: Tab }
  | { page: 'explore' }
  | { page: 'topic'; tag: string }
  | { page: 'following' }
  | { page: 'saved' }
  | { page: 'history' }
  | { page: 'story'; id: string }
  | { page: 'shorts'; id?: string; card?: string }
  | { page: 'outlets' }
  | { page: 'outlet'; id: string }
  | { page: 'about' }
  | { page: 'play' }
  | { page: 'welcome' }
  | { page: 'notfound' }

export function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [a, b] = parts
  if (!a) return { page: 'briefing', tab: 'latest' }
  if (a === 'blindspots') return { page: 'briefing', tab: 'blindspots' }
  if (a === 'for-you') return { page: 'briefing', tab: 'foryou' }
  if (a === 'explore') return { page: 'explore' }
  if (a === 'topic' && b) return { page: 'topic', tag: b }
  if (a === 'following') return b === 'saved' ? { page: 'saved' } : b === 'history' ? { page: 'history' } : { page: 'following' }
  if (a === 'story' && b) return { page: 'story', id: b }
  if (a === 'shorts') return { page: 'shorts', id: b, card: parts[2] }
  if (a === 'outlets') return { page: 'outlets' }
  if (a === 'outlet' && b) return { page: 'outlet', id: b }
  if (a === 'about') return { page: 'about' }
  if (a === 'play') return { page: 'play' }
  if (a === 'welcome') return { page: 'welcome' }
  return { page: 'notfound' }
}

export const href = {
  home: '#/',
  latest: '#/',
  blindspots: '#/blindspots',
  foryou: '#/for-you',
  explore: '#/explore',
  topic: (tag: string) => `#/topic/${encodeURIComponent(tag)}`,
  following: '#/following',
  saved: '#/following/saved',
  history: '#/following/history',
  story: (id: string) => `#/story/${encodeURIComponent(id)}`,
  shorts: (id?: string, card?: string) => (id ? `#/shorts/${encodeURIComponent(id)}${card ? `/${encodeURIComponent(card)}` : ''}` : '#/shorts'),
  outlets: '#/outlets',
  outlet: (id: string) => `#/outlet/${encodeURIComponent(id)}`,
  about: '#/about',
  play: '#/play',
  welcome: '#/welcome',
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))
  useEffect(() => {
    const on = () => {
      const next = parse(location.hash)
      setRoute(next)
      // Switching briefing tabs keeps the scroll position; anything else starts at the top.
      if (next.page !== 'briefing') window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
