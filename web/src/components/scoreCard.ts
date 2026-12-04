/**
 * The shareable result card: a 1080x1350 picture (the size Instagram, WhatsApp and X show whole) drawn on a
 * canvas in the page. Only the player's own round is on it: their score, their right and wrong marks, and our name.
 */
export type Mark = 'ok' | 'no' | 'late'

export interface CardText {
  lang: 'ar' | 'en'
  brand: string
  mode: string
  scored: string
  big: string
  line: string
  pts: string
  cta: string
  site: string
  marks: Mark[]
  colors: string[]
}

const FONT = '"IBM Plex Sans Arabic", system-ui, "Segoe UI", sans-serif'
const MARK: Record<Mark, string> = { ok: '#3DBE8B', no: '#E2575B', late: '#4A4F57' }

function rounded(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath()
  x.moveTo(l + r, t)
  x.arcTo(l + w, t, l + w, t + h, r)
  x.arcTo(l + w, t + h, l, t + h, r)
  x.arcTo(l, t + h, l, t, r)
  x.arcTo(l, t, l + w, t, r)
  x.closePath()
}

/** Splits text into lines that fit `max` pixels at the current font. */
function wrap(x: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (x.measureText(next).width > max && cur) {
      lines.push(cur)
      cur = w
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

export async function drawScoreCard(c: CardText): Promise<Blob | null> {
  const W = 1080
  const H = 1350
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const x = cv.getContext('2d')
  if (!x) return null
  try {
    await Promise.all(['600', '700'].map((w) => document.fonts.load(`${w} 64px "IBM Plex Sans Arabic"`)))
  } catch {
    /* falls back to the system font */
  }
  x.direction = c.lang === 'ar' ? 'rtl' : 'ltr'
  x.textAlign = 'center'
  x.textBaseline = 'alphabetic'

  // Background: near-black with two soft glows in camp colours (decoration only).
  x.fillStyle = '#0D0E10'
  x.fillRect(0, 0, W, H)
  const glow = (cx: number, cy: number, r: number, col: string) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `${col}33`)
    g.addColorStop(1, `${col}00`)
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
  }
  glow(140, 160, 620, c.colors[0] || '#10E0D8')
  glow(960, 1180, 680, c.colors[c.colors.length - 1] || '#F070AA')

  // Panel
  rounded(x, 60, 60, W - 120, H - 120, 48)
  x.fillStyle = 'rgba(22,24,28,0.88)'
  x.fill()
  x.strokeStyle = 'rgba(255,255,255,0.10)'
  x.lineWidth = 2
  x.stroke()

  const mid = W / 2
  x.fillStyle = '#A3A9B0'
  x.font = `600 34px ${FONT}`
  x.fillText(c.brand, mid, 190)

  x.fillStyle = '#C9CDD2'
  x.font = `600 38px ${FONT}`
  x.fillText(c.mode, mid, 290)

  x.fillStyle = '#F2F3F4'
  x.font = `700 64px ${FONT}`
  x.fillText(c.scored, mid, 440)

  // The big score, always left to right so "8/10" never flips.
  x.save()
  x.direction = 'ltr'
  x.font = `700 230px ${FONT}`
  const bw = x.measureText(c.big).width
  const grad = x.createLinearGradient(mid - bw / 2, 0, mid + bw / 2, 0)
  grad.addColorStop(0, '#10E0D8')
  grad.addColorStop(0.5, '#BFA0FF')
  grad.addColorStop(1, '#F070AA')
  x.fillStyle = grad
  x.fillText(c.big, mid, 680)
  x.restore()

  x.fillStyle = '#F2F3F4'
  x.font = `600 50px ${FONT}`
  let y = 790
  for (const line of wrap(x, c.line, W - 240)) {
    x.fillText(line, mid, y)
    y += 64
  }

  x.fillStyle = '#A3A9B0'
  x.font = `600 40px ${FONT}`
  x.fillText(c.pts, mid, y + 20)

  // One square per question, in answer order (left to right in both languages, like a progress row).
  const n = c.marks.length
  const size = n > 10 ? 54 : 64
  const gap = 14
  const rowW = n * size + (n - 1) * gap
  let left = mid - rowW / 2
  const top = y + 80
  for (const m of c.marks) {
    rounded(x, left, top, size, size, 14)
    x.fillStyle = MARK[m]
    x.fill()
    left += size + gap
  }

  x.fillStyle = '#F2F3F4'
  x.font = `700 46px ${FONT}`
  x.fillText(c.cta, mid, Math.min(top + size + 86, H - 240))

  // Camp colour bar and the site.
  const barW = W - 320
  const seg = barW / Math.max(1, c.colors.length)
  c.colors.forEach((col, i) => {
    rounded(x, 160 + i * seg + 3, H - 196, seg - 6, 14, 7)
    x.fillStyle = col
    x.fill()
  })
  x.save()
  x.direction = 'ltr'
  x.fillStyle = '#F2F3F4'
  x.font = `700 46px ${FONT}`
  x.fillText(c.site, mid, H - 112)
  x.restore()

  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'))
}
