import { asset } from '../data'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import { CampDot } from '../components/ui'

const TEXT = {
  ar: {
    title: 'كيف نعمل',
    lead: '«خلف الخبر» لا يخبرك بما تصدّقه. يضع أمامك كيف روت كل جهة القصة نفسها، ومن يملك كل منفذ، لتقرأ خارج فقاعتك وتحكم بنفسك.',
    labelsH: 'التصنيفات تصف الملكية، لا الحقيقة',
    labels: 'لكل منفذ تصنيفان: المعسكر (من يتبع خطّه: دولة، أو حزب، أو مالك خاص، أو مستقل) ونوع السيطرة (مملوكة للدولة، ممولة من الدولة، هيئة بث عامة، حزب أو فصيل، رجل أعمال، مستقلة، أو غير معلنة). لا نعطي أي منفذ «درجة ثقة». كل تصنيف مرفق بمصادره في صفحة المنفذ.',
    campsH: 'المعسكرات وألوانها',
    camps: 'الألوان للتمييز فقط. اخترناها بعيداً عن الأحمر والأخضر وعن ألوان الأعلام حتى لا توحي بحكم.',
    controlsH: 'أنواع السيطرة',
    howH: 'كيف نصنع كل قصة',
    how: [
      'نجمع عناوين آخر 48 ساعة من 20 منفذاً إخبارياً، من خلاصاتها الإخبارية مباشرة، أو عبر بحث أخبار Google في الموقع حين يحجب القراءة الآلية.',
      'نجمع المقالات التي تتحدث عن الحدث نفسه في قصة واحدة.',
      'يقرأ نموذج ذكاء اصطناعي (Claude من Anthropic) كل مقال ليستخرج الوقائع والادعاءات والمصطلحات ودرجة النبرة العاطفية.',
      'نعرض أولاً ما يتفق عليه الجميع، ثم أين تختلف الروايات، ثم كل مقال بجانب الجهة التي تملك منفذه.',
    ],
    limitsH: 'حدود هذه الأداة',
    limits: 'التحليل الآلي قد يخطئ، فاقرأ المقالات الأصلية قبل الحكم. النبرة العاطفية تقيس اللغة لا الصدق. غياب منفذ عن قصة قد يعني أن موقعه لم يكن متاحاً لنا، لا أنه تجاهلها. نعرض العناوين والروابط فقط، والمقالات الكاملة على مواقعها الأصلية.',
    fundH: 'من يموّل «خلف الخبر»',
    fund: 'لا يموّل «خلف الخبر» أحد حتى الآن. بُني خلال هاكاثون «AI Hack for Freedom»، ولا يتلقى أموالاً من أي حكومة أو حزب أو شركة. إن تغيّر ذلك فسنذكر الممولين هنا. لا يجمع الموقع بيانات القرّاء ولا يتتبع ما تقرأ، ويُحفظ اختيار اللغة على جهازك فقط. تُحمَّل صور القصص مباشرة من المنفذ الذي نشرها، مع ذكر مصدر كل صورة، لذا يرى خادم ذلك المنفذ أن متصفحك طلب الصورة.',
  },
  en: {
    title: 'How we work',
    lead: 'Behind the News does not tell you what to believe. It puts side by side how each side told the same story, and who owns each outlet, so you can read outside your bubble and judge for yourself.',
    labelsH: 'Labels describe ownership, not truth',
    labels: 'Every outlet has two labels: its camp (whose line it follows: a state, a party, a private owner, or independent) and its control type (state-owned, state-funded, public broadcaster, party or faction, businessman-owned, independent, or undisclosed). We give no outlet a “trust score”. Every label links to its sources on the outlet’s page.',
    campsH: 'Camps and their colours',
    camps: 'Colours only tell camps apart. We avoided red, green and flag colours so none of them reads as a verdict.',
    controlsH: 'Control types',
    howH: 'How each story is made',
    how: [
      'We collect the last 48 hours of headlines from 20 news outlets, from their own news feeds or, where a site blocks automated readers, through a Google News search of that site.',
      'Articles about the same event are grouped into one story.',
      'An AI model (Claude, by Anthropic) reads each article to pull out facts, claims, word choices and an emotional-tone score.',
      'We show what everyone agrees on first, then where the accounts differ, then every article next to who owns its outlet.',
    ],
    limitsH: 'Limits of this tool',
    limits: 'Automated analysis can be wrong, so read the original articles before you judge. The emotion score measures language, not truth. An outlet missing from a story may mean we could not reach its site, not that it ignored the story. We show headlines and links only; full articles stay on their own sites.',
    fundH: 'Who funds Behind the News',
    fund: 'Behind the News has no funders yet. It was built at the AI Hack for Freedom hackathon and takes no money from any government, party or company. If that changes, the funders will be listed here. The site collects no reader data and does not track what you read; your language choice is stored only on your device. Story photos load directly from the outlet that published them and are credited on each photo, so the outlet can see that your browser asked for the picture.',
  },
}

export function About() {
  const { t, lang } = useI18n()
  const meta = useMeta()
  const names = useNames()
  const x = TEXT[lang]
  const usedCamps = new Set(meta.file.outlets.map((o) => o.camp))
  const camps = meta.file.camps.filter((c) => usedCamps.has(c.id))
  const usedControls = new Set(meta.file.outlets.map((o) => o.control))
  const controls = meta.file.controls.filter((c) => usedControls.has(c.id))
  return (
    <div className="stack gap22 narrow">
      <img className="about-logo" src={asset('brand/logo-960.webp')} width={960} height={720} alt={lang === 'ar' ? 'شعار خلف الخبر' : 'Behind the News logo'} decoding="async" />
      <p className="motto">{t('tagline')}</p>
      <h1 className="h1">{x.title}</h1>
      <p className="lead">{x.lead}</p>
      <section className="card section">
        <h2 className="h2">{x.labelsH}</h2>
        <p className="body">{x.labels}</p>
      </section>
      <section className="card section">
        <h2 className="h2">{x.campsH}</h2>
        <p className="body">{x.camps}</p>
        <div className="camp-grid">
          {camps.map((c) => (
            <span key={c.id} className="row gap8 center"><CampDot id={c.id} size={14} />{names.camp(c.id)}</span>
          ))}
        </div>
        <h3 className="h3 mt">{x.controlsH}</h3>
        <ul className="facts">
          {controls.map((c) => <li key={c.id}>{names.control(c.id)}</li>)}
        </ul>
      </section>
      <section className="card section">
        <h2 className="h2">{x.howH}</h2>
        <ol className="facts">
          {x.how.map((h, i) => <li key={i}>{h}</li>)}
        </ol>
      </section>
      <section className="card section">
        <h2 className="h2">{x.limitsH}</h2>
        <p className="body">{x.limits}</p>
      </section>
      <section className="card section">
        <h2 className="h2">{x.fundH}</h2>
        <p className="body">{x.fund}</p>
      </section>
    </div>
  )
}
