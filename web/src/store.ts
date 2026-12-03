// Everything personal (saved stories, reading history, followed topics, which
// camps' articles you opened) lives in this browser's localStorage only.
// Nothing is sent anywhere.
import { useEffect, useState } from 'react'

export interface Prefs {
  onboarded: boolean
  saved: string[] // story ids, newest first
  history: { id: string; at: string }[] // opened stories, newest first
  topics: string[] // followed tags (English tag text, the stable key)
  campReads: Record<string, number> // articles opened, by camp
}

const KEY = 'btn-prefs-v1'
const EMPTY: Prefs = { onboarded: false, saved: [], history: [], topics: [], campReads: {} }

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Prefs>) } : { ...EMPTY }
  } catch {
    return { ...EMPTY }
  }
}

let state: Prefs = read()
const listeners = new Set<() => void>()

function write(next: Prefs) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* private mode or full storage: keep it in memory */
  }
  listeners.forEach((f) => f())
}

export function usePrefs(): Prefs {
  const [s, setS] = useState(state)
  useEffect(() => {
    const f = () => setS(state)
    listeners.add(f)
    return () => void listeners.delete(f)
  }, [])
  return s
}

export const prefs = {
  get: () => state,
  finishOnboarding: (topics: string[]) => write({ ...state, onboarded: true, topics }),
  toggleSaved: (id: string) =>
    write({ ...state, saved: state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [id, ...state.saved] }),
  toggleTopic: (tag: string) =>
    write({ ...state, topics: state.topics.includes(tag) ? state.topics.filter((x) => x !== tag) : [...state.topics, tag] }),
  visit: (id: string) =>
    write({ ...state, history: [{ id, at: new Date().toISOString() }, ...state.history.filter((h) => h.id !== id)].slice(0, 100) }),
  readCamp: (camp: string) => write({ ...state, campReads: { ...state.campReads, [camp]: (state.campReads[camp] || 0) + 1 } }),
  clear: () => write({ ...EMPTY, onboarded: true }),
}
