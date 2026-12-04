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
    ar: 'نجمع تغطية منافذ إخبارية عربية لكل قصة، ونُظهر من يموّلها، وما يتفق عليه الجميع، وأين تختلف الروايات.',
    en: 'We group coverage from Arabic-language news outlets for each story, and show who funds them, what everyone agrees on, and where the accounts differ.',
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
  mapLabel: { ar: 'خريطة: الدول التي تقف خلف المنافذ التي غطّت القصة', en: 'Map: the countries behind the outlets that covered this story' },
  mapHint: { ar: 'اضغط على دولة لترى منافذها وعدد مقالاتها.', en: 'Tap a country to see its outlets and their articles.' },
  mapClose: { ar: 'إغلاق', en: 'Close' },
  mapWorld: { ar: 'العالم كله', en: 'Whole world' },
  mapZoomIn: { ar: 'تكبير', en: 'Zoom in' },
  mapBasisBacker: { ar: 'تظهر المنافذ في بلد الجهة التي تملكها أو تموّلها.', en: 'Outlets are placed in the country of whoever owns or funds them.' },
  mapBasisBase: { ar: 'تمويل هذه المنافذ غير معلن أو أنها مستقلة، لذا تظهر في البلد الذي تعمل منه.', en: 'These outlets are independent or don’t disclose their funding, so they are placed where they are based.' },
  mapBasisMixed: { ar: 'تظهر المنافذ في بلد مموّلها؛ والمستقلة أو غير المعلنة التمويل في البلد الذي تعمل منه.', en: 'Outlets are placed in their funder’s country; independent ones, or ones that don’t disclose funding, where they are based.' },
  whoCoveredSub: { ar: 'عدد المقالات حسب الجهة المالكة أو الداعمة. الألوان للتمييز فقط ولا تعني حكماً.', en: 'Articles by owner or backer. Colours tell camps apart; they are not a verdict.' },
  notCovered: { ar: 'لم يغطّها', en: 'Not covered by' },
  agreed: { ar: 'ما يتفق عليه الجميع', en: 'What everyone agrees on' },
  agreedSub: { ar: 'وقائع وردت في تغطية معظم المعسكرات. نبدأ بها قبل الاختلافات.', en: 'Facts reported across most camps. We start here, before the differences.' },
  differ: { ar: 'أين تختلف الروايات', en: 'Where they differ' },
  differSub: { ar: 'ادعاءات يطرحها طرف ولا يذكرها أو ينفيها طرف آخر. لا نحكم بصحتها.', en: 'Claims one side makes and another omits or denies. We do not rule on which is true.' },
  assertedBy: { ar: 'يقول بها', en: 'Asserted by' },
  disputedBy: { ar: 'ينفيها أو يشكّك فيها', en: 'Disputed by' },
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
  emotionSub: { ar: '0 هادئة · 100 تحريضية. تقيس اللغة لا الصدق. اضغط على أي معسكر لترى السبب.', en: '0 calm · 100 inflammatory. Measures language, not truth. Tap a camp to see why.' },
  emoKeywords: { ar: 'عبارات رفعت الدرجة', en: 'Phrases that raised the score' },
  emoWhy: { ar: 'الدرجة متوسط نبرة {a} من هذا المعسكر. هذه المقالات، والعبارات التي رفعت درجتها، وسبب كل منها:', en: 'The score is the average tone of {a} from this camp. Here they are, with the phrases that raised each score and why:' },
  emoNoPhrases: { ar: 'لم نجد عبارات مشحونة؛ اللغة وصفية.', en: 'No loaded phrases found; the language is descriptive.' },
  allArticles: { ar: 'كل المقالات حسب المعسكر', en: 'Every article, by camp' },
  allArticlesSub: { ar: 'تحقّق من عملنا: اقرأ المقالات بنفسك واحكم. العبارات المظلّلة هي ما رفع درجة النبرة؛ اضغط عليها لترى السبب.', en: 'Check our work: read the articles yourself and judge. Highlighted phrases raised the emotion score; tap one to see why.' },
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

  briefing: { ar: 'الموجز', en: 'Briefing' },
  explore: { ar: 'استكشف', en: 'Explore' },
  following: { ar: 'متابعاتي', en: 'Following' },
  tabLatest: { ar: 'أحدث العناوين', en: 'Latest headlines' },
  tabForYou: { ar: 'لك', en: 'For you' },
  digest: { ar: 'خلاصة اليومين', en: 'The last 48 hours' },
  digestTag: { ar: 'ملخّص', en: 'Recap' },
  alsoToday: { ar: 'وأيضاً', en: 'Also' },
  save: { ar: 'احفظ القصة', en: 'Save story' },
  unsave: { ar: 'أزل من المحفوظات', en: 'Remove from saved' },
  settings: { ar: 'المنهجية والإعدادات', en: 'Method and settings' },
  forYouIntro: {
    ar: 'مواضيعك أولاً، مع قصص تغطيها جهات نادراً ما تقرأ لها. يُحسب ذلك على جهازك فقط.',
    en: 'Your topics first, plus stories covered by sides you rarely read. Worked out on your device only.',
  },
  forYouEmpty: { ar: 'اختر مواضيع تتابعها من «استكشف» لتظهر قصصها هنا.', en: 'Follow topics in Explore and their stories will show up here.' },
  outsideBubble: { ar: 'من خارج فقاعتك', en: 'Outside your bubble' },
  matchesTopic: { ar: 'تتابع: {t}', en: 'You follow: {t}' },
  onlyCoveredBy: { ar: 'غطّتها فقط تقريباً: {c}', en: 'Covered almost only by {c}' },
  search: { ar: 'ابحث في القصص والمواضيع', en: 'Search stories and topics' },
  searchLabel: { ar: 'بحث', en: 'Search' },
  noResults: { ar: 'لا نتائج.', en: 'No results.' },
  mostCovered: { ar: 'الأكثر تغطية', en: 'Most covered' },
  mostCoveredSub: { ar: 'القصص التي كتبت عنها أكثر المنافذ في آخر {h} ساعة', en: 'The stories most outlets wrote about in the last {h} hours' },
  moreStories: { ar: 'مزيد من القصص', en: 'More stories' },
  topics: { ar: 'المواضيع', en: 'Topics' },
  trending: { ar: 'رائجة', en: 'Trending' },
  yours: { ar: 'مواضيعك', en: 'Yours' },
  follow: { ar: 'تابِع', en: 'Follow' },
  unfollow: { ar: 'إلغاء المتابعة', en: 'Unfollow' },
  collections: { ar: 'مجموعات', en: 'Collections' },
  collection: { ar: 'مجموعة', en: 'Collection' },
  mightMissed: { ar: 'ربما فاتك', en: 'You might have missed' },
  mightMissedSub: { ar: 'قصص لم تصل إلى جمهور بعض الجهات', en: 'Stories some sides’ audiences never saw' },
  whoOwns: { ar: 'من يملك ماذا', en: 'Who owns what' },
  whoOwnsSub: { ar: 'المنافذ ومن يموّلها', en: 'The outlets and who funds them' },
  topicStories: { ar: 'قصص عن «{t}»', en: 'Stories about “{t}”' },
  history: { ar: 'سجل القراءة', en: 'Read history' },
  saved: { ar: 'القصص المحفوظة', en: 'Saved stories' },
  followedTopics: { ar: 'المواضيع التي تتابعها', en: 'Topics you follow' },
  followedEmpty: { ar: 'ستظهر هنا المواضيع التي تتابعها.', en: 'Topics you follow will show up here.' },
  savedEmpty: { ar: 'لم تحفظ أي قصة بعد. اضغط على علامة الحفظ في أي قصة.', en: 'No saved stories yet. Tap the bookmark on any story.' },
  historyEmpty: { ar: 'لم تفتح أي قصة بعد.', en: 'You haven’t opened a story yet.' },
  goneStory: { ar: 'لم تعد هذه القصة ضمن آخر {h} ساعة.', en: 'This story is no longer in the last {h} hours.' },
  balance: { ar: 'ميزان قراءتك', en: 'Your reading balance' },
  balanceSub: { ar: 'المقالات التي فتحتها، حسب الجهة المالكة. يُحفظ على جهازك فقط.', en: 'Articles you opened, by who owns the outlet. Stored on your device only.' },
  balanceEmpty: { ar: 'افتح مقالات من صفحة أي قصة ليظهر ميزانك هنا.', en: 'Open articles from any story page and your balance shows up here.' },
  clearData: { ar: 'امسح بياناتي من هذا الجهاز', en: 'Clear my data from this device' },
  privacyNote: { ar: 'لا حسابات ولا تتبّع: كل ما في هذه الصفحة محفوظ في متصفحك فقط.', en: 'No accounts, no tracking: everything on this page is stored in your browser only.' },
  welcome1a: { ar: 'لكل خبر أكثر من رواية.', en: 'Every story has more than one telling.' },
  welcome1b: { ar: 'نضعها جنباً إلى جنب.', en: 'We put them side by side.' },
  welcome2a: { ar: 'لا نقول لك ماذا تصدّق.', en: 'We don’t tell you what to believe.' },
  welcome2b: { ar: 'نقول لك من يملك كل منفذ، ونترك الحكم لك.', en: 'We tell you who owns each outlet, and leave the judging to you.' },
  welcome3: { ar: 'اختر مواضيعك', en: 'Pick your topics' },
  welcome3sub: { ar: 'اختر 3 مواضيع أو أكثر. يبقى اختيارك على جهازك.', en: 'Pick 3 or more. Your choice stays on your device.' },
  continue: { ar: 'متابعة', en: 'Continue' },
  skipIntro: { ar: 'تخطَّ', en: 'Skip' },
  start: { ar: 'ابدأ القراءة', en: 'Start reading' },
  exampleStory: { ar: 'مثال من قصص اليوم', en: 'An example from today’s stories' },
  back: { ar: 'رجوع', en: 'Back' },
  statStories: { ar: 'قصص', en: 'Stories' },
  statArticles: { ar: 'مقالات', en: 'Articles' },
  statOutlets: { ar: 'منافذ نتابعها', en: 'Outlets tracked' },
  statTone: { ar: 'متوسط النبرة', en: 'Average tone' },
  heroTitle: { ar: 'خبر واحد، وكل من رواه.', en: 'One story. Everyone who told it.' },
  heroSub: {
    ar: 'اقرأ الخبر كما رواه كل طرف، واعرف من يملك كل منفذ، ولاحظ ما يتجاهله كل معسكر.',
    en: 'Read the news as each side told it, see who owns each outlet, and notice what each camp leaves out.',
  },
  topStory: { ar: 'القصة الأبرز', en: 'Top story' },
  photoBy: { ar: 'صورة: {o}', en: 'Photo: {o}' },
  topStories: { ar: 'أبرز القصص', en: 'Top stories' },
  topStoriesSub: { ar: 'القصص التي غطّتها أكثر المنافذ، مع نصيب كل معسكر.', en: 'The stories most outlets covered, with each camp’s share.' },
  minRead: { ar: '{n} د قراءة', en: '{n} min read' },
  blindShort: { ar: 'قصص غطّاها طرف بكثافة بينما غاب عنها طرف آخر.', en: 'Stories one side covered heavily while another stayed silent.' },
  seeAll: { ar: 'عرض الكل', en: 'See all' },
  topShare: { ar: '{p}٪ من التغطية من {c} · {s}', en: '{p}% {c} coverage · {s}' },
  dataTitle: { ar: 'اليوم بالأرقام', en: 'Today in data' },
  dataSub: { ar: 'كل رسم هنا مبني على المقالات التي جمعناها في آخر {h} ساعة.', en: 'Every chart here is built from the articles we collected in the last {h} hours.' },
  matrixTitle: { ar: 'من غطّى ماذا', en: 'Who covered what' },
  matrixSub: { ar: 'كل صف قصة وكل عمود معسكر. الرقم عدد المقالات، والمربع الفارغ يعني أن المعسكر لم ينشر عنها شيئاً.', en: 'Each row is a story, each column a camp. The number is articles; an empty square means that camp published nothing on it.' },
  scatterTitle: { ar: 'أين ترتفع الحرارة', en: 'Where the heat is' },
  scatterSub: { ar: 'كل دائرة قصة. كلما اتجهت يميناً غطّتها معسكرات أكثر، وكلما ارتفعت كانت لغتها أكثر انفعالاً. الحجم عدد المقالات.', en: 'Each circle is a story. Further right, more camps covered it; higher up, more emotional language. Size is the number of articles.' },
  scatterX: { ar: 'عدد المعسكرات التي غطّتها', en: 'Camps covering it' },
  volumeTitle: { ar: 'من يتحدث أكثر', en: 'Who is talking most' },
  volumeSub: { ar: 'عدد المقالات لكل معسكر، وكم قصة غطّى من أصل {n}.', en: 'Articles per camp, and how many of the {n} stories it covered.' },
  coveredOf: { ar: '{a} من {b} قصة', en: '{a} of {b} stories' },
  topicNews: { ar: 'أخبار {t}', en: '{t} news' },
  readMore: { ar: 'المزيد', en: 'Read more' },
  whenTitle: { ar: 'من نشر أولاً', en: 'Who reported first' },
  whenSub: { ar: 'المعسكرات بترتيب أول تغطية لكل منها. يمتد الشريط من أول مقال إلى آخر مقال، والرقم عدد المقالات، والوقت هو المدة بعد أول خبر.', en: 'Each camp in the order it first reported. The bar runs from its first article to its last, the number is how many it published, and the time is how long after the first report it joined.' },
  whenFirst: { ar: 'الأول', en: 'First' },
  watchBriefing: { ar: 'شاهد الموجز المصوّر', en: 'Watch the video briefing' },
  editorChecked: { ar: 'مراجَعة يدوياً', en: 'Checked by hand' },
  shorts: { ar: 'مقاطع', en: 'Shorts' },
  shortsTitle: { ar: 'مقاطع قصيرة', en: 'Shorts' },
  notInSample: { ar: 'لم نجدها في عيّنتنا من', en: 'Not found in our sample from' },
  shortsBack: { ar: 'العودة إلى المقاطع', en: 'Back to Shorts' },
  everyHeadline: { ar: 'كل العناوين', en: 'Every headline' },
  articlesByCamp: { ar: 'المقالات حسب المعسكر', en: 'Articles by camp' },
  wordChoices: { ar: 'اختيار الكلمات', en: 'Word choices' },
  openShort: { ar: 'افتح', en: 'Open' },
  saveShort: { ar: 'احفظ', en: 'Save' },
  savedShort: { ar: 'محفوظة', en: 'Saved' },
  swipeHint: { ar: 'اسحب للمزيد', en: 'Swipe for more' },
  nextStory: { ar: 'التالي', en: 'Next' },
  share: { ar: 'مشاركة', en: 'Share' },
  shareStory: { ar: 'شارك القصة', en: 'Share this story' },
  shareStoryText: { ar: 'الخبر نفسه، روايات مختلفة. شاهد كيف رواه كل طرف: {h}', en: 'Same news, different stories. See how each side told it: {h}' },
  linkCopied: { ar: 'نُسخ الرابط', en: 'Link copied' },
  tapSound: { ar: 'اضغط لتشغيل الصوت', en: 'Tap for sound' },
  soundOff: { ar: 'كتم الصوت', en: 'Mute' },
  outletsCamps: { ar: '{o} منفذاً · {c} معسكرات', en: '{o} outlets · {c} camps' },
  coveredAcross: { ar: 'غطّتها {n} معسكرات', en: 'Covered across {n} camps' },
  noBlindHere: { ar: 'لا نقطة عمياء: وجدنا تغطية من أطراف عدة.', en: 'No blind spot: we found coverage from several sides.' },
  checkedSearch: { ar: 'تحققنا ببحث إضافي', en: 'Checked by follow-up search' },
  foundLater: { ar: 'وجدها البحث الإضافي', en: 'The follow-up search found' },
  sameEvent: { ar: 'الحدث نفسه، بكلمات مختلفة', en: 'Same event, different words' },
  sameEventSub: { ar: 'عنوانان من معسكرين مختلفين. الكلمات المحمّلة مظلّلة.', en: 'Two headlines from two camps. Loaded words are highlighted.' },
  whatTheyShow: { ar: 'ماذا تُظهر الصور', en: 'What they show' },
  whatTheyShowSub: { ar: 'الصور التي اختارتها كل جهة لهذه القصة، موصوفة دون حكم على أصحابها.', en: 'The photos each camp chose for this story, described without judging who chose them.' },
  graphicTap: { ar: 'صورة قاسية، اضغط للعرض', en: 'Graphic image, tap to view' },
  graphicHidden: { ar: 'صورة قاسية', en: 'Graphic image' },
  olderPhoto: { ar: 'صورة أقدم · {m}', en: 'Older photo · {m}' },
  notThisEvent: { ar: 'قد لا تُظهر هذا الحدث', en: 'May not show this event' },
  unclearEvent: { ar: 'غير واضح إن كانت تُظهر هذا الحدث', en: 'Unclear if it shows this event' },
  effect: { ar: 'الأثر', en: 'Effect' },
  playQ: { ar: 'السؤال {n} من {of}', en: 'Question {n} of {of}' },
  playStreak: { ar: 'إجابات صحيحة متتالية', en: 'Right answers in a row' },
  playPts: { ar: '{n} نقطة', en: '{n} pts' },
  playNext: { ar: 'العنوان التالي', en: 'Next headline' },
  playSeeScore: { ar: 'اعرض نتيجتي', en: 'See my score' },
  playEverySide: { ar: 'كيف رواها كل طرف', en: 'How every side told it' },
  playHow: { ar: 'الإجابة الأسرع تكسب نقاطاً إضافية خلال {s} ثانية، ولا حدّ للوقت. السلسلة تضاعف المكافأة.', en: 'Answer within {s} seconds for bonus points; there is no time limit. Streaks add more.' },
  playRank1: { ar: 'محقق إعلامي', en: 'Media detective' },
  playRank2: { ar: 'قارئ حاد الملاحظة', en: 'Sharp reader' },
  playRank3: { ar: 'على الطريق', en: 'Getting there' },
  playRank4: { ar: 'عين جديدة', en: 'Fresh eyes' },
  playSummary: { ar: '{r} من {n} صحيحة · أطول سلسلة {k}', en: '{r} of {n} right · longest streak {k}' },
  playRecord: { ar: 'رقم قياسي جديد!', en: 'New personal best!' },
  playBest: { ar: 'أفضل نتيجة لك: {n}', en: 'Your best: {n}' },
  playShare: { ar: 'شارك نتيجتك', en: 'Share your score' },
  playAgain: { ar: 'جولة جديدة', en: 'Play again' },
  playReview: { ar: 'عناوين هذه الجولة', en: 'This round’s headlines' },
  playShareText: { ar: 'خمّنت المعسكر وراء {r} من {n} عناوين ({s} نقطة) على «خلف الخبر». هل تستطيع التفوق عليّ؟', en: 'I matched {r} of {n} headlines to the camp behind them ({s} pts) on Behind the News. Can you beat me?' },
  playPromo: { ar: 'هل تعرف من يقف وراء العنوان؟ جولة سريعة من عناوين حقيقية من آخر 48 ساعة.', en: 'Can you tell who is behind a headline? A quick round of real headlines from the last 48 hours.' },
  playStart: { ar: 'العب الآن', en: 'Play now' },
  playFull: { ar: 'العب جولة كاملة', en: 'Play a full round' },
  guessCamp: { ar: 'خمّن المعسكر', en: 'Guess the camp' },
  guessSub: { ar: 'من أي معسكر جاء هذا العنوان؟', en: 'Which camp is this headline from?' },
  guessRight: { ar: 'صحيح!', en: 'Right!' },
  guessWrong: { ar: 'ليس تماماً', en: 'Not quite' },
  guessAnswer: { ar: 'إنه {c}، من {o}.', en: 'It was {c}, from {o}.' },
  guessScore: { ar: 'السلسلة {n} · النتيجة {a} من {b}', en: 'Streak {n} · Score {a} of {b}' },
  openFull: { ar: 'افتح القصة كاملة', en: 'Open the full story' },
  openFullSub: { ar: 'كل مقال، وكل كلمة، ومن يموّل كل منفذ.', en: 'Every article, every word choice, and who funds each outlet.' },
  seeInFull: { ar: 'التفاصيل', en: 'See more' },
  depicts_casualties: { ar: 'ضحايا', en: 'Casualties' },
  depicts_children: { ar: 'أطفال', en: 'Children' },
  depicts_fighters_weapons: { ar: 'مسلحون وأسلحة', en: 'Fighters & weapons' },
  depicts_security_forces: { ar: 'قوات أمن', en: 'Security forces' },
  depicts_officials: { ar: 'مسؤولون', en: 'Officials' },
  depicts_crowds_protest: { ar: 'حشود واحتجاج', en: 'Crowds & protest' },
  depicts_destruction: { ar: 'دمار', en: 'Destruction' },
  depicts_military_hardware: { ar: 'عتاد عسكري', en: 'Military hardware' },
  depicts_map_graphic: { ar: 'خريطة أو رسم', en: 'Map or graphic' },
  depicts_everyday_life: { ar: 'حياة يومية', en: 'Everyday life' },
  depicts_other: { ar: 'أخرى', en: 'Other' },
  firstBy: { ar: 'أول من نشرها: {o} ({c})', en: 'First reported by {o} ({c})' },
  firstAhead: { ar: '، قبل أي منفذ آخر نتابعه بـ{t}', en: ', {t} before any other outlet we track' },
  covBarLabel: { ar: 'توزيع المقالات حسب المعسكر', en: 'Articles by camp' },
  silentOn: { ar: 'لم نجدها في عيّنتنا من', en: 'Not found in our sample from' },
  noneSilent: { ar: 'وجدنا تغطية من كل المعسكرات التي نتابعها.', en: 'We found coverage from every camp we track.' },
  echoIf: { ar: 'لو اكتفيت بمنافذ {c}', en: 'If you only read {c} outlets' },
  echoSee: { ar: 'سترى {n} من أصل {t}', en: 'you would see {n} of {t}' },
  echoMiss: { ar: 'وتفوتك تغطية: {m}', en: 'and miss what these camps reported: {m}' },
  echoAll: { ar: 'وهذه كل التغطية التي وجدناها لهذه القصة.', en: 'and that is all the coverage we found for this story.' },
  echoHint: { ar: 'اضغط على أي معسكر لترى ما يفوتك إن اكتفيت به.', en: 'Tap any camp to see what reading only that side would leave out.' },
  howEachTells: { ar: 'كيف يرويها كل طرف', en: 'How each side tells it' },
  mostSides: { ar: 'ذكرتها معظم الأطراف', en: 'Reported by most sides' },
  oneSideOnly: { ar: 'طرف واحد فقط', en: 'Only one side' },
  tabHome: { ar: 'الرئيسية', en: 'Home' },
  yourBriefing: { ar: 'موجزك', en: 'Your briefing' },
  seeEverySide: { ar: 'كل العناوين وكل الأطراف', en: 'See every headline and every side' },
  moreTopStories: { ar: 'المزيد من القصص', en: 'More stories' },
  sourcesShort: { ar: '{n} مصادر', en: '{n} sources' },
  briefingAsOf: { ar: 'الموجز حتى {d}', en: 'Briefing as of {d}' },
  englishOnly: { ar: 'بالإنجليزية فقط', en: 'English only' },
  arabicOnly: { ar: 'بالعربية فقط', en: 'Arabic only' },
  videoBriefings: { ar: 'موجزات مصوّرة', en: 'Video briefings' },
  videoBriefingsSub: { ar: 'كل قصة في فيديو قصير يعرض ما قاله كل طرف دون أن ينحاز لأحد.', en: 'Each story in a short video that shows what each side said without taking one.' },
  briefingBadge: { ar: 'موجز مصوّر', en: 'Video briefing' },
  playBriefing: { ar: 'تشغيل الموجز المصوّر: {h}', en: 'Play the video briefing: {h}' },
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
  sourcesP: {
    ar: { zero: 'لا مصادر', one: 'مصدر واحد', two: 'مصدران', few: '{n} مصادر', many: '{n} مصدراً', other: '{n} مصدر' },
    en: { one: '1 source', other: '{n} sources' },
  },
  storiesP: {
    ar: { zero: 'لا قصص', one: 'قصة واحدة', two: 'قصتان', few: '{n} قصص', many: '{n} قصة', other: '{n} قصة' },
    en: { one: '1 story', other: '{n} stories' },
  },
  hoursN: {
    ar: { one: 'ساعة', two: 'ساعتين', few: '{n} ساعات', many: '{n} ساعة', other: '{n} ساعة' },
    en: { one: '1 hour', other: '{n} hours' },
  },
  minutesN: {
    ar: { one: 'دقيقة', two: 'دقيقتين', few: '{n} دقائق', many: '{n} دقيقة', other: '{n} دقيقة' },
    en: { one: '1 minute', other: '{n} minutes' },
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
  /** Joins names with the comma of the current language. */
  list: (items: string[]) => string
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
  const list: Ctx['list'] = (items) => items.join(lang === 'ar' ? '، ' : ', ')
  return <I18n.Provider value={{ lang, setLang, t, tn, pick, label, list }}>{children}</I18n.Provider>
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
