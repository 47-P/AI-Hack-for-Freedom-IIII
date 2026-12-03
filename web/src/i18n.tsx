import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Label } from './types'

export type Lang = 'ar' | 'en'

const STR = {
  skip: { ar: 'تخطَّ إلى المحتوى', en: 'Skip to content' },
  tagline: { ar: 'قصة واحدة، كل الزوايا', en: 'One story, every angle' },
  navStories: { ar: 'القصص', en: 'Stories' },
  navBlind: { ar: 'النقاط العمياء', en: 'Blindspots' },
  navOutlets: { ar: 'المنافذ', en: 'Outlets' },
  navAbout: { ar: 'المنهجية', en: 'Method' },
  switchLang: { ar: 'English', en: 'العربية' },
  switchLangLabel: { ar: 'Switch to English', en: 'التبديل إلى العربية' },
  menu: { ar: 'القائمة', en: 'Menu' },
  homeTitle: { ar: 'أخبار اليوم كما رواها كل طرف', en: 'Today’s news as each side told it' },
  homeIntro: {
    ar: 'نجمع تغطية 20 منفذاً إخبارياً عربياً لكل قصة، ونُظهر من يموّلها، وما يتفق عليه الجميع، وأين تختلف الروايات.',
    en: 'We group coverage from 20 Arabic-language news outlets for each story, and show who funds them, what everyone agrees on, and where the accounts differ.',
  },
  updated: { ar: 'آخر تحديث', en: 'Updated' },
  missing: { ar: 'غائب', en: 'Missing' },
  none: { ar: 'لا أحد', en: 'none' },
  emotion: { ar: 'النبرة العاطفية', en: 'Emotional tone' },
  calm: { ar: 'هادئة', en: 'Calm' },
  charged: { ar: 'مشحونة', en: 'Charged' },
  inflammatory: { ar: 'تحريضية', en: 'Inflammatory' },
  blindspot: { ar: 'نقطة عمياء', en: 'Blindspot' },
  coverageLabel: { ar: 'توزيع التغطية حسب المعسكر', en: 'Coverage split by camp' },
  allStories: { ar: 'كل القصص', en: 'All stories' },
  allCamps: { ar: 'الكل', en: 'All' },
  filterCamp: { ar: 'تصفية حسب المعسكر', en: 'Filter by camp' },
  noStories: { ar: 'لا توجد قصص بعد.', en: 'No stories yet.' },
  loading: { ar: 'جارٍ التحميل…', en: 'Loading…' },
  loadError: { ar: 'تعذّر تحميل البيانات.', en: 'Could not load the data.' },
  notFound: { ar: 'لم نجد هذه الصفحة.', en: 'Page not found.' },
  sample: { ar: 'بيانات تجريبية: لم تُنشر بيانات حقيقية بعد', en: 'Sample data: real data not published yet' },
  whoCovered: { ar: 'من غطّى القصة', en: 'Who covered it' },
  whoCoveredSub: { ar: 'عدد المقالات حسب الجهة المالكة أو الداعمة. الألوان للتمييز فقط ولا تعني حكماً.', en: 'Articles by owner or backer. Colours tell camps apart; they are not a verdict.' },
  notCovered: { ar: 'لم يغطّها', en: 'Not covered by' },
  agreed: { ar: 'ما يتفق عليه الجميع', en: 'What everyone agrees on' },
  agreedSub: { ar: 'وقائع وردت في تغطية معظم المعسكرات. نبدأ بها قبل الاختلافات.', en: 'Facts reported across most camps. We start here, before the differences.' },
  differ: { ar: 'أين تختلف الروايات', en: 'Where they differ' },
  differSub: { ar: 'ادعاءات يطرحها طرف ولا يذكرها أو ينفيها طرف آخر. لا نحكم بصحتها.', en: 'Claims one side makes and another omits or denies. We do not rule on which is true.' },
  assertedBy: { ar: 'يقول بها', en: 'Asserted by' },
  disputedBy: { ar: 'تنفيها', en: 'Disputed by' },
  words: { ar: 'اختيار الكلمات', en: 'Word choice' },
  wordsSub: { ar: 'ماذا يسمّي كل طرف الشيء نفسه.', en: 'What each side calls the same thing.' },
  concept: { ar: 'المفهوم', en: 'Concept' },
  term: { ar: 'المصطلح', en: 'Term' },
  usedBy: { ar: 'من استخدمه', en: 'Used by' },
  blame: { ar: 'خريطة اللوم', en: 'Blame map' },
  blameSub: { ar: 'من يقدّمه كل طرف كمسؤول، وكضحية، وكبطل.', en: 'Who each side casts as responsible, as victim and as hero.' },
  camp: { ar: 'المعسكر', en: 'Camp' },
  villain: { ar: 'المسؤول', en: 'Responsible' },
  victim: { ar: 'الضحية', en: 'Victim' },
  hero: { ar: 'البطل', en: 'Hero' },
  conflicts: { ar: 'تضارب مصالح', en: 'Conflicts of interest' },
  conflictsSub: { ar: 'منافذ تغطي قصة تكون الجهة الداعمة لها طرفاً فيها.', en: 'Outlets covering a story their backer is part of.' },
  emotionByCamp: { ar: 'النبرة العاطفية حسب المعسكر', en: 'Emotional tone by camp' },
  emotionSub: { ar: '0 هادئة · 100 تحريضية. تقيس اللغة لا الصدق.', en: '0 calm · 100 inflammatory. Measures language, not truth.' },
  allArticles: { ar: 'كل المقالات حسب المعسكر', en: 'Every article, by camp' },
  allArticlesSub: { ar: 'العبارات المظلّلة هي ما رفع درجة النبرة العاطفية. مرّر عليها أو اضغط لترى السبب.', en: 'Highlighted phrases raised the emotion score. Hover or tap to see why.' },
  framing: { ar: 'التأطير', en: 'Framing' },
  loadedPhrases: { ar: 'عبارات مشحونة', en: 'Loaded phrases' },
  readOriginal: { ar: 'اقرأ المقال الأصلي', en: 'Read the original' },
  outletsTitle: { ar: 'المنافذ', en: 'Outlets' },
  outletsIntro: { ar: 'من يملك كل منفذ ومن يموّله، مع مصادر كل تصنيف.', en: 'Who owns and funds each outlet, with the sources for every label.' },
  owner: { ar: 'المالك / الجهة الداعمة', en: 'Owner / backer' },
  control: { ar: 'نوع السيطرة', en: 'Control' },
  basedIn: { ar: 'المقر', en: 'Based in' },
  status: { ar: 'الوضع', en: 'Status' },
  affiliation: { ar: 'التصنيف التفصيلي', en: 'Detailed label' },
  notes: { ar: 'ملاحظات وتنبيهات', en: 'Notes and red flags' },
  sources: { ar: 'مصادر هذا التصنيف', en: 'Sources for this label' },
  labelNote: { ar: 'ملاحظة على التصنيف', en: 'Note on this label' },
  labelDisclaimer: { ar: 'التصنيف يصف الملكية والتمويل، لا دقة التغطية.', en: 'The label describes ownership and funding, not accuracy.' },
  recentStories: { ar: 'قصص حديثة غطّاها هذا المنفذ', en: 'Recent stories this outlet covered' },
  noRecent: { ar: 'لم يظهر هذا المنفذ في قصص الفترة الحالية.', en: 'This outlet does not appear in the current stories.' },
  englishNote: { ar: 'بعض هذه المعلومات مأخوذة من جدول البحث كما كُتبت بالإنجليزية.', en: 'Owner, notes and sources come from our research sheet, written in English.' },
  blindTitle: { ar: 'النقاط العمياء', en: 'Blindspots' },
  blindIntro: { ar: 'قصص غطّاها طرف بكثافة بينما تجاهلها آخرون. إن كنت تتابع معسكراً واحداً، فهذه أخبار ربما لم تصلك.', en: 'Stories one side covered heavily while others ignored them. If you follow one camp, these may never have reached you.' },
  missedBy: { ar: 'لم يصل إلى جمهور', en: 'Missed by' },
  coveredBy: { ar: 'غطّاها', en: 'Covered by' },
  ignoredBy: { ar: 'تجاهلها', en: 'Ignored by' },
  kindOnly: { ar: 'تغطية من طرف واحد', en: 'One-sided coverage' },
  kindIgnored: { ar: 'تجاهلها معسكر', en: 'Ignored by a camp' },
  noBlind: { ar: 'لا توجد نقاط عمياء في هذه الفترة.', en: 'No blindspots in this period.' },
  website: { ar: 'الموقع', en: 'Website' },
  collected: { ar: 'مقالات جُمعت في هذه الفترة', en: 'Articles collected this period' },
  viaGoogle: { ar: 'عبر أخبار Google', en: 'via Google News' },
  viaGoogleTitle: { ar: 'وجدنا هذا المقال عبر أخبار Google؛ الرابط يمرّ بها ثم يفتح المقال الأصلي.', en: 'Found through Google News; the link passes through Google News, then opens the original article.' },
} as const

export type StrKey = keyof typeof STR

// Arabic counts change form with the number (1, 2, 3-10, 11-99, 100+).
type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
const PLURALS: Record<string, { ar: Forms; en: Forms }> = {
  articles: {
    ar: { zero: 'لا مقالات', one: 'مقال واحد', two: 'مقالان', few: '{n} مقالات', many: '{n} مقالاً', other: '{n} مقال' },
    en: { one: '1 article', other: '{n} articles' },
  },
  outletsN: {
    ar: { zero: 'لا منافذ', one: 'منفذ واحد', two: 'منفذان', few: '{n} منافذ', many: '{n} منفذاً', other: '{n} منفذ' },
    en: { one: '1 outlet', other: '{n} outlets' },
  },
  campsN: {
    ar: { zero: 'لا معسكرات', one: 'معسكر واحد', two: 'معسكران', few: '{n} معسكرات', many: '{n} معسكراً', other: '{n} معسكر' },
    en: { one: '1 camp', other: '{n} camps' },
  },
  lastHours: {
    ar: { one: 'آخر ساعة', two: 'آخر ساعتين', few: 'آخر {n} ساعات', many: 'آخر {n} ساعة', other: 'آخر {n} ساعة' },
    en: { one: 'last hour', other: 'last {n} hours' },
  },
}
export type PluralKey = keyof typeof PLURALS

interface Ctx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (k: StrKey, vars?: Record<string, string | number>) => string
  tn: (k: PluralKey, n: number) => string
  pick: <T extends Record<string, unknown>>(o: T, base: string) => string
  label: (l: Label | undefined, fallbackId: string) => string
}

const I18n = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') === 'en' ? 'en' : 'ar'))
  useEffect(() => {
    localStorage.setItem('lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const t: Ctx['t'] = (k, vars) => {
    let s: string = STR[k][lang]
    if (vars) for (const [n, v] of Object.entries(vars)) s = s.replace(`{${n}}`, String(v))
    return s
  }
  const tn: Ctx['tn'] = (k, n) => {
    const forms = PLURALS[k][lang]
    const rule = new Intl.PluralRules(lang).select(n)
    return (forms[rule] ?? forms.other).replace('{n}', String(n))
  }
  // Picks `${base}_ar` / `${base}_en`, falling back to the other language.
  const pick: Ctx['pick'] = (o, base) => {
    const own = o[`${base}_${lang}`]
    const other = o[`${base}_${lang === 'ar' ? 'en' : 'ar'}`]
    return String(own || other || '')
  }
  const label: Ctx['label'] = (l, id) => (l ? (lang === 'ar' ? l.name_ar || l.name_en : l.name_en) : id)
  return <I18n.Provider value={{ lang, setLang, t, tn, pick, label }}>{children}</I18n.Provider>
}

export function useI18n() {
  const c = useContext(I18n)
  if (!c) throw new Error('useI18n outside provider')
  return c
}

export function timeAgo(iso: string, lang: Lang): string {
  const d = new Date(iso).getTime()
  if (!d) return ''
  const mins = Math.round((Date.now() - d) / 60000)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute')
  const h = Math.round(mins / 60)
  if (Math.abs(h) < 48) return rtf.format(-h, 'hour')
  return rtf.format(-Math.round(h / 24), 'day')
}
