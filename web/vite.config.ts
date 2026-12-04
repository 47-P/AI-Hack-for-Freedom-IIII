import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Share pages. The app uses hash routes, which link previews (WhatsApp, X, Telegram, Facebook) never see, so every
 * shared story would show the same generic card. At build time this writes s/<id>/index.html (Arabic) and
 * s/<id>/en/index.html for each story: its own title and summary for the preview, then a redirect to the
 * story in the app (or to Shorts with ?to=shorts). A 404.html sends old share links for stories that have left
 * the window to the app, which then says the story was not found.
 */
const SITE = (process.env.SITE_URL || 'https://behindthenews.org').replace(/\/$/, '')

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

type Story = { id: string; headline_ar: string; headline_en: string; summary_ar: string; summary_en: string }

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return null
  }
}

function sharePages(): Plugin {
  let base = '/'
  return {
    name: 'share-pages',
    apply: 'build',
    configResolved(c) {
      base = c.base
    },
    writeBundle(opts) {
      const out = opts.dir || 'dist'
      const stories = readJson<{ stories: Story[] }>('public/data/stories.json')?.stories || []
      const abs = (p: string) => `${SITE}${base}${p.replace(/^\//, '')}`
      for (const s of stories) {
        for (const lang of ['ar', 'en'] as const) {
          const title = (lang === 'en' ? s.headline_en : s.headline_ar) || s.headline_ar || s.headline_en
          const desc = clip((lang === 'en' ? s.summary_en : s.summary_ar) || '', 200)
          const site = lang === 'en' ? 'Behind the News' : 'خلف الخبر'
          // Always our own card: video posters are frames of broadcast footage, and link previews keep a copy.
          const img = abs('og.jpg')
          const url = abs(`s/${s.id}/${lang === 'en' ? 'en/' : ''}`)
          const story = `${base}#/story/${encodeURIComponent(s.id)}`
          const html = `<!doctype html>
<html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${site}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0D0E10">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Behind the News · خلف الخبر">
<meta property="og:locale" content="${lang === 'en' ? 'en_GB' : 'ar_AR'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${esc(story)}">
<style>html{background:#0D0E10;color:#F2F3F4;font-family:system-ui,sans-serif}a{color:#9CC7EE}</style>
</head>
<body>
<p><a href="${esc(story)}">${esc(title)}</a></p>
<script>
(function () {
  try { if (!localStorage.getItem('lang')) localStorage.setItem('lang', '${lang}') } catch (e) {}
  var to = /[?&]to=shorts\\b/.test(location.search) ? 'shorts' : 'story'
  location.replace('${base}#/' + to + '/${encodeURIComponent(s.id)}')
})()
</script>
</body>
</html>
`
          const dir = join(out, 's', s.id, lang === 'en' ? 'en' : '')
          mkdirSync(dir, { recursive: true })
          writeFileSync(join(dir, 'index.html'), html)
        }
      }
      // GitHub Pages serves 404.html for any missing path: send old share links to the story route, all else home.
      if (!existsSync(join(out, '404.html')))
        writeFileSync(
          join(out, '404.html'),
          `<!doctype html><meta charset="utf-8"><title>خلف الخبر · Behind the News</title><meta name="robots" content="noindex"><style>html{background:#0D0E10}</style>
<script>
(function () {
  var base = '${base}'
  var m = location.pathname.slice(base.length - 1).match(/^\\/s\\/([^/]+)/)
  var to = /[?&]to=shorts\\b/.test(location.search) ? 'shorts' : 'story'
  location.replace(base + (m ? '#/' + to + '/' + m[1] : ''))
})()
</script>`,
        )
      console.log(`share-pages: ${stories.length * 2} pages`)
    },
  }
}

/**
 * Flags for the "who covered it" bubble chart: square SVGs from country-flag-icons, served at flags/<A2>.svg.
 * Copied into the build, and served from node_modules while developing, so they are plain files the page loads
 * one at a time, never part of the app's code.
 */
const FLAG_DIR = 'node_modules/country-flag-icons/1x1'
function flags(): Plugin {
  return {
    name: 'flags',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/flags\/([A-Z]{2}(?:-[A-Z0-9]+)?)\.svg(?:\?|$)/.exec(req.url || '')
        const file = m && join(FLAG_DIR, `${m[1]}.svg`)
        if (!file || !existsSync(file)) return next()
        res.setHeader('Content-Type', 'image/svg+xml')
        res.setHeader('Cache-Control', 'max-age=86400')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const f of readdirSync(FLAG_DIR).filter((x) => x.endsWith('.svg')))
        this.emitFile({ type: 'asset', fileName: `flags/${f}`, source: readFileSync(join(FLAG_DIR, f)) })
    },
  }
}

export default defineConfig({
  plugins: [react(), sharePages(), flags()],
})
