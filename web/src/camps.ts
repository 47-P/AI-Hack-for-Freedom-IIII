// Tuned for the dark theme. Camp colours are categorical only: no red/green, no flag colours, and each
// differs in lightness as well as hue. The eight tracked camps (the seven plus American) were checked as a
// set on the dark surface #17181B: every pair at least ΔE 15 apart for normal vision (OKLab x100), and
// colour-blind pairs carry text labels too. American (#10E0D8, aqua) is ΔE 16+ from all seven, worst
// colour-blind pair 8.4 (deutan, against Independent grey). Matched loosely by id so the pipeline
// can use its own slugs ("saudi-arabia", "saudi", "Saudi Arabia" all work).

const PALETTE: [RegExp, string][] = [
  [/qatar/, '#F070AA'],
  [/saudi/, '#DCAA22'],
  [/uae|emirat/, '#0E9480'],
  [/egypt/, '#D0835A'],
  [/iran/, '#BFA0FF'],
  [/turk/, '#3FB5B0'],
  [/russia/, '#AC9683'],
  [/china/, '#DC8EA3'],
  [/europ|west/, '#D66A2C'],
  [/israel/, '#2B6FCF'],
  [/united-states|americ|usa?/, '#10E0D8'],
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
