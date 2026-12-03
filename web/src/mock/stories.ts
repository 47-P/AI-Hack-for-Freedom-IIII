// Sample data for building the UI before the pipeline's files exist.
// Every text here is placeholder content, not real reporting.
import type { StoriesFile, StoryDetail, StorySummary, Article } from '../types'

const now = Date.now()
const ago = (h: number) => new Date(now - h * 3600_000).toISOString()

function summary(
  id: string,
  n: number,
  coverage: Record<string, number>,
  missing: string[],
  blindspot: StorySummary['blindspot'],
  emotion: number,
): StorySummary {
  const emotion_by_camp: Record<string, number> = {}
  Object.keys(coverage).forEach((c, i) => (emotion_by_camp[c] = Math.max(5, Math.min(95, emotion + (i % 2 ? -18 : 14) - i * 3))))
  const articles = Object.values(coverage).reduce((a, b) => a + b, 0)
  return {
    id,
    headline_ar: `[قصة تجريبية ${n}: عنوان محايد يكتبه التحليل]`,
    headline_en: `[Sample story ${n}: neutral headline written by the analysis]`,
    summary_ar: '[ملخص محايد من جملتين: ما الذي حدث، وأين، ومتى، دون تبنّي رواية أي طرف.]',
    summary_en: '[A neutral two-sentence summary: what happened, where and when, without adopting any side’s account.]',
    first_seen: ago(n * 4 + 6),
    last_updated: ago(n * 2),
    article_count: articles,
    outlet_count: Math.min(articles, Object.keys(coverage).length + 3),
    coverage,
    missing_camps: missing,
    blindspot,
    emotion_avg: emotion,
    emotion_by_camp,
    tags: n % 2 ? ['[وسم]'] : ['[tag]'],
  }
}

const S: StorySummary[] = [
  summary('sample-1', 1, { qatar: 4, 'iran-allies': 4, 'saudi-arabia': 3, western: 3, egypt: 2, turkey: 1 }, ['uae', 'israel', 'russia', 'independent', 'local-private-owner'], null, 58),
  summary('sample-2', 2, { 'iran-allies': 6, russia: 1 }, ['qatar', 'saudi-arabia', 'uae', 'western', 'israel', 'egypt', 'turkey', 'independent', 'local-private-owner'], { kind: 'only', camps: ['iran-allies'], note_ar: 'غطّتها المنافذ الإيرانية وحلفاؤها فقط تقريباً', note_en: 'Covered almost only by Iran-aligned outlets' }, 81),
  summary('sample-3', 3, { 'saudi-arabia': 3, uae: 2, western: 2, egypt: 1, independent: 1 }, ['qatar', 'iran-allies', 'turkey', 'russia', 'israel', 'local-private-owner'], { kind: 'ignored', camps: ['qatar', 'iran-allies'], note_ar: 'لم تغطّها المنافذ القطرية ولا الإيرانية', note_en: 'Not covered by Qatari or Iran-aligned outlets' }, 24),
  summary('sample-4', 4, { israel: 2, western: 2, 'saudi-arabia': 2, qatar: 3, 'iran-allies': 3, 'local-private-owner': 1 }, ['egypt', 'turkey', 'russia', 'uae', 'independent'], null, 66),
  summary('sample-5', 5, { independent: 2, western: 2 }, ['qatar', 'saudi-arabia', 'uae', 'egypt', 'iran-allies', 'turkey', 'russia', 'israel', 'local-private-owner'], { kind: 'only', camps: ['independent', 'western'], note_ar: 'غطّتها المنافذ المستقلة والغربية فقط', note_en: 'Covered only by independent and Western outlets' }, 35),
]

export const mockStories: StoriesFile = { generated_at: ago(1), window_hours: 48, stories: S }

const OUTLETS: Record<string, string[]> = {
  qatar: ['al-jazeera-arabic', 'al-araby-tv-al-araby-al-jadeed'],
  'saudi-arabia': ['al-arabiya', 'asharq-al-awsat', 'independent-arabia'],
  uae: ['sky-news-arabia'],
  western: ['bbc-news-arabic', 'france-24-arabic', 'dw-arabic'],
  israel: ['makan-33'],
  turkey: ['anadolu-agency-arabic'],
  russia: ['rt-arabic'],
  egypt: ['al-ahram'],
  'iran-allies': ['al-mayadeen', 'al-alam', 'irna-arabic', 'al-masirah'],
  independent: ['daraj-media', 'mada-masr'],
  'local-private-owner': ['lbci'],
}

export function mockStory(id: string): StoryDetail | null {
  const s = S.find((x) => x.id === id)
  if (!s) return null
  const articles: Article[] = []
  Object.entries(s.coverage).forEach(([camp, n]) => {
    for (let i = 0; i < n; i++) {
      const outlets = OUTLETS[camp] || []
      const e = s.emotion_by_camp[camp] ?? 40
      articles.push({
        outlet_id: outlets[i % Math.max(1, outlets.length)] || camp,
        url: '#',
        title: `[عنوان المقال كما نُشر ${i + 1}]`,
        published_at: ago(i * 3 + 1),
        emotion: e,
        emotion_label: e >= 70 ? 'inflammatory' : e >= 40 ? 'charged' : 'calm',
        loaded_phrases: e >= 40 ? [{ text: '[عبارة مشحونة]', why_ar: '[سبب التظليل]', why_en: '[why this phrase is loaded]' }] : [],
        framing_ar: '[كيف قدّم المنفذ القصة]',
        framing_en: '[How this outlet framed the story]',
      })
    }
  })
  const camps = Object.keys(s.coverage)
  return {
    ...s,
    articles,
    agreed_facts: [1, 2, 3].map((i) => ({ text_ar: `[واقعة متفق عليها ${i}]`, text_en: `[Agreed fact ${i}]` })),
    disputed_claims: camps.length > 2 ? [
      { claim_ar: '[ادعاء تجريبي 1]', claim_en: '[Sample claim 1]', asserted_by: camps.slice(0, 2), disputed_by: camps.slice(2, 3) },
      { claim_ar: '[ادعاء تجريبي 2]', claim_en: '[Sample claim 2]', asserted_by: camps.slice(2, 4), disputed_by: [] },
    ] : [],
    word_choices: [
      { concept_ar: '[المفهوم أ]', concept_en: '[Concept A]', terms: camps.slice(0, 3).map((c, i) => ({ term: `[مصطلح ${i + 1}]`, camps: [c], outlets: (OUTLETS[c] || []).slice(0, 1) })) },
    ],
    blame_map: camps.slice(0, 4).map((c) => ({ camp: c, villain_ar: '[الطرف المُلام]', villain_en: '[Blamed party]', victim_ar: '[الضحية]', victim_en: '[Victim]', hero_ar: '[البطل]', hero_en: '[Hero]' })),
    conflict_flags: camps.includes('qatar') ? [{ outlet_id: 'al-jazeera-arabic', reason_ar: '[سبب التنبيه]', reason_en: '[Reason for the flag]' }] : [],
  }
}
