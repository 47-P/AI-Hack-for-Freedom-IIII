import type { Lang } from './i18n'
import type { StorySummary } from './types'

export interface Topic {
  key: string // English tag, the stable key
  label: string // shown in the reader's language
  count: number
}

/** Every tag in the current stories, most used first. */
export function topicsOf(stories: StorySummary[], lang: Lang): Topic[] {
  const map = new Map<string, Topic>()
  for (const s of stories) {
    const ar = s.tags_ar || []
    s.tags.forEach((key, i) => {
      const label = lang === 'ar' && ar[i] ? ar[i] : key
      const t = map.get(key)
      if (t) t.count++
      else map.set(key, { key, label, count: 1 })
    })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export function topicLabel(stories: StorySummary[], key: string, lang: Lang): string {
  return topicsOf(stories, lang).find((t) => t.key === key)?.label ?? key
}

export const byLatest = (a: StorySummary, b: StorySummary) => b.last_updated.localeCompare(a.last_updated)
export const byCoverage = (a: StorySummary, b: StorySummary) => b.article_count - a.article_count || b.outlet_count - a.outlet_count
