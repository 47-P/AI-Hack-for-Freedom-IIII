import { useEffect, useState } from 'react'

// Hash routing works on any static host without rewrites:
// #/  #/story/<id>  #/outlets  #/outlet/<id>  #/blindspots  #/about
export type Route =
  | { page: 'home' }
  | { page: 'story'; id: string }
  | { page: 'outlets' }
  | { page: 'outlet'; id: string }
  | { page: 'blindspots' }
  | { page: 'about' }
  | { page: 'notfound' }

export function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [a, b] = parts
  if (!a) return { page: 'home' }
  if (a === 'story' && b) return { page: 'story', id: b }
  if (a === 'outlets') return { page: 'outlets' }
  if (a === 'outlet' && b) return { page: 'outlet', id: b }
  if (a === 'blindspots') return { page: 'blindspots' }
  if (a === 'about') return { page: 'about' }
  return { page: 'notfound' }
}

export const href = {
  home: '#/',
  story: (id: string) => `#/story/${encodeURIComponent(id)}`,
  outlets: '#/outlets',
  outlet: (id: string) => `#/outlet/${encodeURIComponent(id)}`,
  blindspots: '#/blindspots',
  about: '#/about',
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parse(location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
