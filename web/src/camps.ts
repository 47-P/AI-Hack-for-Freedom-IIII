// Camp colours are categorical only: no red/green, no flag colours, and each
// differs in lightness as well as hue. Matched loosely by id so the pipeline
// can use its own slugs ("saudi-arabia", "saudi", "Saudi Arabia" all work).

const PALETTE: [RegExp, string][] = [
  [/qatar/, '#8E4B7A'],
  [/saudi/, '#B98A2E'],
  [/uae|emirat/, '#5E7F94'],
  [/egypt/, '#A35F38'],
  [/iran/, '#4B56A3'],
  [/turk/, '#2B8A8A'],
  [/russia/, '#7B6A5C'],
  [/china/, '#B5657A'],
  [/west/, '#2F4B7C'],
  [/israel/, '#4F9BD1'],
  [/gov/, '#5C6F4E'],
  [/party|faction/, '#9C5B8F'],
  [/private|business/, '#8F8F36'],
  [/indep/, '#6A6E73'],
]
const EXTRA = ['#3E7C6B', '#A0784F', '#6B5FA8', '#7F8C3A', '#4E6E8E']

export function campColor(id: string): string {
  const k = id.toLowerCase()
  for (const [re, c] of PALETTE) if (re.test(k)) return c
  let h = 0
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return EXTRA[h % EXTRA.length]
}

/** Emotion scale (0-100): its own neutral-to-amber ramp, never the camp colours. */
export function emotionColor(v: number): string {
  if (v >= 70) return '#B8622B'
  if (v >= 40) return '#D9A441'
  return '#AEB5BC'
}

export function emotionBand(v: number): 'calm' | 'charged' | 'inflammatory' {
  return v >= 70 ? 'inflammatory' : v >= 40 ? 'charged' : 'calm'
}
