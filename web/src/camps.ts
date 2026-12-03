// Tuned for the dark theme. Camp colours are categorical only: no red/green, no flag colours, and each
// differs in lightness as well as hue. Matched loosely by id so the pipeline
// can use its own slugs ("saudi-arabia", "saudi", "Saudi Arabia" all work).

const PALETTE: [RegExp, string][] = [
  [/qatar/, '#C07AAA'],
  [/saudi/, '#D9AE4E'],
  [/uae|emirat/, '#86AFC4'],
  [/egypt/, '#D0835A'],
  [/iran/, '#7C88DB'],
  [/turk/, '#3FB5B0'],
  [/russia/, '#AC9683'],
  [/china/, '#DC8EA3'],
  [/europ|west/, '#5E8BD6'],
  [/israel/, '#8CCBF0'],
  [/gov/, '#93AD7C'],
  [/party|faction/, '#BE84B2'],
  [/private|business/, '#BDBD52'],
  [/indep/, '#A3A9B0'],
]
const EXTRA = ['#5FB38F', '#C99A6B', '#9A8CDB', '#A3B35A', '#6E9AC2']

export function campColor(id: string): string {
  const k = id.toLowerCase()
  for (const [re, c] of PALETTE) if (re.test(k)) return c
  let h = 0
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return EXTRA[h % EXTRA.length]
}

/** Emotion scale (0-100): its own neutral-to-amber ramp, never the camp colours. */
export function emotionColor(v: number): string {
  if (v >= 70) return '#E8794A'
  if (v >= 40) return '#E3B04B'
  return '#7D858E'
}

export function emotionBand(v: number): 'calm' | 'charged' | 'inflammatory' {
  return v >= 70 ? 'inflammatory' : v >= 40 ? 'charged' : 'calm'
}
