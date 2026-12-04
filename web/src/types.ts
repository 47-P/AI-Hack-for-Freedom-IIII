// Data contract shared with the pipeline, which writes these files into web/public/data/.

export interface Label {
  id: string
  name_en: string
  name_ar: string
}

export interface Outlet {
  id: string
  name_en: string
  name_ar: string
  website: string
  camp: string
  control: string
  affiliation: string
  owner: string
  based_in: string
  status: string
  notes: string
  sources: string[]
  source_links: string[]
  label_note: string
  // Optional Arabic versions, shown in Arabic mode when present.
  owner_ar?: string
  based_in_ar?: string
  status_ar?: string
  notes_ar?: string
  label_note_ar?: string
  /** Articles the collector found for this outlet in the current window. */
  articles_collected?: number
  /** ISO 3166-1 alpha-3 country for the coverage map: the backer's country, or where it is based when funding is undisclosed or it is independent. */
  map_country?: string
  map_country_basis?: 'backer' | 'base'
}

export interface OutletsFile {
  generated_at: string
  camps: Label[]
  controls: Label[]
  outlets: Outlet[]
}

export interface Blindspot {
  kind: 'only' | 'ignored'
  camps: string[]
  note_ar: string
  note_en: string
}

/** Shorts only: the blind spot after a follow-up search of the missing camps' outlets. */
export interface BlindspotCheck {
  checked: boolean
  found?: { camp: string; outlet_id: string; title: string; url: string }[]
  blindspot: Blindspot | null
  missing_camps: string[]
}

export type Depicts =
  | 'casualties' | 'children' | 'fighters_weapons' | 'security_forces' | 'officials' | 'crowds_protest'
  | 'destruction' | 'military_hardware' | 'map_graphic' | 'everyday_life' | 'other'

export interface VisualImage {
  article_index?: number
  outlet_id: string
  camp: string
  url: string
  article_url?: string
  depicts?: Depicts[]
  description_en?: string
  description_ar?: string
  emphasis_en?: string
  emphasis_ar?: string
  intensity?: number
  graphic?: boolean
  children_harmed?: boolean
  older_photo?: { month: string } | null
  matches_story?: 'yes' | 'no' | 'unclear'
}

export interface Visuals {
  summary_en?: string
  summary_ar?: string
  by_camp?: { camp: string; line_en?: string; line_ar?: string }[]
  images?: VisualImage[]
}

export interface Quiz {
  article_index?: number
  outlet_id: string
  camp: string
  headline: string
  headline_en?: string
  why_en?: string
  why_ar?: string
}

/** A photo from one of the story's articles, shown with a credit to its outlet. */
export interface StoryImage {
  url: string
  outlet_id: string
  article_url: string
}

export interface StorySummary {
  id: string
  headline_ar: string
  headline_en: string
  summary_ar: string
  summary_en: string
  first_seen: string
  last_updated: string
  article_count: number
  outlet_count: number
  coverage: Record<string, number>
  missing_camps: string[]
  blindspot: Blindspot | null
  emotion_avg: number
  emotion_by_camp: Record<string, number>
  tags: string[]
  tags_ar?: string[]
  image?: StoryImage | null
}

export interface StoriesFile {
  generated_at: string
  window_hours: number
  stories: StorySummary[]
  /** Stories kept only because a briefing video is built on them; older than the window. Filled in by the loader. */
  pinned?: StorySummary[]
  /** Duplicate story ids folded into another story (old id -> the story that has the video). */
  merged?: Record<string, string>
}

export type Lang2 = 'ar' | 'en'

export interface Briefing {
  story_id: string
  as_of: string
  videos: Partial<Record<Lang2, string>>
  poster?: string
  captions?: Partial<Record<Lang2, string>>
  /** Length of the Arabic cut; duration_by_lang gives each language's own length when they differ. */
  duration_s?: number
  duration_by_lang?: Partial<Record<Lang2, number>>
  /** Vertical (9:16) cut for Shorts, under videos/<story_id>/shorts/. */
  shorts?: { videos: Partial<Record<Lang2, string>>; captions?: Partial<Record<Lang2, string>>; poster?: string; duration_s?: number; duration_by_lang?: Partial<Record<Lang2, number>> }
}

export interface BriefingsFile {
  briefings: Briefing[]
}

export type EmotionLabel = 'calm' | 'charged' | 'inflammatory'

export interface LoadedPhrase {
  text: string
  /** English translation of the phrase, when the pipeline provides it. */
  text_en?: string
  why_ar: string
  why_en: string
}

export interface Article {
  outlet_id: string
  url: string
  title: string
  /** English translation of the headline, when the pipeline provides it. */
  title_en?: string
  /** Lead image URL from the outlet (optional). */
  image?: string
  published_at: string
  emotion: number
  emotion_label: EmotionLabel
  loaded_phrases: LoadedPhrase[]
  framing_ar: string
  framing_en: string
  /** How the collector found it; google_news links are Google News redirects. */
  via?: 'rss' | 'google_news'
  /** Shorts only: the outlet's own link behind a Google News link. */
  publisher_url?: string
  /** Shorts only: a photo found for an article that had no image. */
  photo?: string
}

export interface AgreedFact {
  text_ar: string
  text_en: string
  /** Exact substrings of the text to show in bold (optional). */
  highlights_ar?: string[]
  highlights_en?: string[]
}

export interface DisputedClaim {
  claim_ar: string
  claim_en: string
  asserted_by: string[]
  disputed_by: string[]
  asserted_by_outlets?: string[]
  disputed_by_outlets?: string[]
}

export interface WordChoice {
  concept_ar: string
  concept_en: string
  terms: { term: string; term_en?: string; camps: string[]; outlets: string[] }[]
}

export interface BlameRow {
  camp: string
  villain_ar: string
  villain_en: string
  victim_ar: string
  victim_en: string
  hero_ar: string
  hero_en: string
}

export interface ConflictFlag {
  outlet_id: string
  reason_ar: string
  reason_en: string
}

export interface StoryDetail extends StorySummary {
  /** Set when an editor checked the story's analysis against the articles by hand. */
  editor_note_ar?: string
  editor_note_en?: string
  visuals?: Visuals | null
  quiz?: Quiz | null
  blindspot_check?: BlindspotCheck | null
  articles: Article[]
  agreed_facts: AgreedFact[]
  disputed_claims: DisputedClaim[]
  word_choices: WordChoice[]
  blame_map: BlameRow[]
  conflict_flags: ConflictFlag[]
}
