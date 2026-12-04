import type { Lang2 } from './types'

/**
 * Links meant for sharing. Story links go to a small static page per story (built by vite.config.ts) that carries
 * the story's own title, summary and picture for link previews, then forwards to the story in the app.
 * Hash routes stay the app's routes; the share page only exists so previews look right on WhatsApp, X and the rest.
 */
const root = () => `${location.origin}${import.meta.env.BASE_URL}`

export const shareLink = {
  story: (id: string, lang: Lang2) => `${root()}s/${encodeURIComponent(id)}/${lang === 'en' ? 'en/' : ''}`,
  short: (id: string, lang: Lang2) => `${root()}s/${encodeURIComponent(id)}/${lang === 'en' ? 'en/' : ''}?to=shorts`,
  play: () => `${root()}#/play`,
}

/** Opens the phone's share sheet; on a computer, copies the text and link instead. Resolves to what happened. */
export async function shareOrCopy(data: { url: string; title?: string; text?: string }): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      await navigator.share(data)
      return 'shared'
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
  }
  try {
    await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join('\n'))
    return 'copied'
  } catch {
    return 'failed'
  }
}
