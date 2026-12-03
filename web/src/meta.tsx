import { createContext, useContext, type ReactNode } from 'react'
import type { Label, Outlet, OutletsFile } from './types'
import { useI18n } from './i18n'

interface Meta {
  file: OutletsFile
  camp: (id: string) => Label | undefined
  control: (id: string) => Label | undefined
  outlet: (id: string) => Outlet | undefined
}

const MetaCtx = createContext<Meta | null>(null)

export function MetaProvider({ file, children }: { file: OutletsFile; children: ReactNode }) {
  const camps = new Map(file.camps.map((c) => [c.id, c]))
  const controls = new Map(file.controls.map((c) => [c.id, c]))
  const outlets = new Map(file.outlets.map((o) => [o.id, o]))
  const value: Meta = {
    file,
    camp: (id) => camps.get(id),
    control: (id) => controls.get(id),
    outlet: (id) => outlets.get(id),
  }
  return <MetaCtx.Provider value={value}>{children}</MetaCtx.Provider>
}

export function useMeta() {
  const m = useContext(MetaCtx)
  if (!m) throw new Error('useMeta outside provider')
  return m
}

/** Display names for camps, controls and outlets in the current language. */
export function useNames() {
  const meta = useMeta()
  const { lang, label } = useI18n()
  return {
    camp: (id: string) => label(meta.camp(id), humanize(id)),
    control: (id: string) => label(meta.control(id), humanize(id)),
    outlet: (id: string) => {
      const o = meta.outlet(id)
      if (!o) return humanize(id)
      return lang === 'ar' ? o.name_ar || o.name_en : o.name_en
    },
  }
}

function humanize(id: string) {
  return id.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}
