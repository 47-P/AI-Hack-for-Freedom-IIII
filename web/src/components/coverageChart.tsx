import { useState } from 'react'
import { campColor } from '../camps'
import { useI18n } from '../i18n'
import { useMeta, useNames } from '../meta'
import type { Article, StoryDetail } from '../types'
import { coverageEntries } from './ui'

type Rec = Record<string, unknown>

/**
 * Who covered a story, at a glance: one bar split by camp (widths are article counts), the camps we did
 * not find in our sample, and what reading only one side would leave out. In "full" mode it also shows
 * who reported first, how each side tells it, and what most sides agree on against what only one side says.
 * Colours only tell camps apart; every colour also carries its camp's name.
 */
export function CoverageChart({ s, missing, mode = 'full' }: { s: StoryDetail; missing: string[]; mode?: 'full' | 'compact' }) {
  const { t, tn, list, pick } = useI18n()
  const names = useNames()
  const meta = useMeta()
  const campOf = (a: Article) => meta.outlet(a.outlet_id)?.camp || 'unknown'
  const entries = coverageEntries(s.coverage)
  const total = entries.reduce((n, [, v]) => n + v, 0)
  const [sel, setSel] = useState<string | null>(null)
  const chosen = sel && entries.some(([c]) => c === sel) ? sel : entries[0]?.[0]
  if (!total) return null

  const pct = (n: number) => Math.round((n / total) * 100)
  const chosenN = s.coverage[chosen] || 0
  const others = entries.filter(([c]) => c !== chosen).map(([c]) => names.camp(c))

  return (
    <div className={`cov-chart ${mode}`}>
      {mode === 'full' && firstReported()}

      <div className="cbar" role="group" aria-label={t('covBarLabel')}>
        {entries.map(([c, n], i) => (
          <button
            key={c}
            type="button"
            className={`cbar-seg${c === chosen ? ' on' : ''}`}
            style={{ flexGrow: n, background: campColor(c), animationDelay: `${i * 70}ms` }}
            onClick={() => setSel(c)}
            aria-pressed={c === chosen}
            aria-label={`${names.camp(c)}: ${tn('articles', n)} (${pct(n)}%)`}
            title={`${names.camp(c)}: ${tn('articles', n)} (${pct(n)}%)`}
          />
        ))}
      </div>

      <ul className="cbar-legend">
        {entries.map(([c, n]) => (
          <li key={c}>
            <button type="button" className={c === chosen ? 'on' : ''} onClick={() => setSel(c)} aria-pressed={c === chosen}>
              <span className="cbar-key" style={{ background: campColor(c) }} aria-hidden="true" />
              <span>{names.camp(c)}</span>
              <span className="muted num">{n} · {pct(n)}%</span>
            </button>
          </li>
        ))}
      </ul>

      {missing.length > 0 ? (
        <div className="cbar-silent">
          <span className="cbar-silent-k">{t('silentOn')}</span>
          {missing.map((c) => (
            <span key={c} className="cbar-ghost" style={{ borderColor: campColor(c) }}>
              {names.camp(c)} <span className="num">0</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="small muted cbar-all">{t('noneSilent')}</p>
      )}

      {entries.length > 0 && (
        <div className="echo" style={{ borderInlineStartColor: campColor(chosen) }} aria-live="polite">
          <p>
            <b>{t('echoIf', { c: names.camp(chosen) })}</b>, {t('echoSee', { n: chosenN, t: tn('articles', total) })}
            {others.length ? <>, {t('echoMiss', { m: list(others) })}.</> : <> {t('echoAll')}</>}
          </p>
          {entries.length > 1 && <p className="small muted">{t('echoHint')}</p>}
        </div>
      )}

      {mode === 'full' && howEachTells(entries.map(([c]) => c))}
      {mode === 'full' && agreeVsOne()}
    </div>
  )

  function firstReported() {
    const arts = [...s.articles].filter((a) => !isNaN(Date.parse(a.published_at))).sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at))
    const first = arts[0]
    if (!first) return null
    const next = arts.find((a) => a.outlet_id !== first.outlet_id)
    const gap = next ? Date.parse(next.published_at) - Date.parse(first.published_at) : 0
    const mins = Math.round(gap / 60000)
    const ahead = mins >= 60 ? tn('hoursN', Math.round(mins / 60)) : mins >= 5 ? tn('minutesN', mins) : ''
    return (
      <p className="cov-first">
        {t('firstBy', { o: names.outlet(first.outlet_id), c: names.camp(campOf(first)) })}
        {ahead && t('firstAhead', { t: ahead })}
      </p>
    )
  }

  function howEachTells(order: string[]) {
    // Each camp's earliest article that has a framing note.
    const rows = order
      .map((c) => {
        const a = s.articles
          .filter((x) => campOf(x) === c && pick(x as unknown as Rec, 'framing'))
          .sort((x, y) => Date.parse(x.published_at) - Date.parse(y.published_at))[0]
        return a ? { c, text: pick(a as unknown as Rec, 'framing') } : null
      })
      .filter((x): x is { c: string; text: string } => !!x)
    if (!rows.length) return null
    return (
      <div className="stack gap8">
        <h3 className="cov-h">{t('howEachTells')}</h3>
        <ul className="frames">
          {rows.map((r) => (
            <li key={r.c} style={{ borderInlineStartColor: campColor(r.c) }}>
              <b>{names.camp(r.c)}:</b> {r.text}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  function agreeVsOne() {
    const agreed = s.agreed_facts[0]
    const one = s.disputed_claims.find((c) => c.asserted_by.length === 1)
    if (!agreed && !one) return null
    return (
      <div className="av1">
        {agreed && (
          <p className="av1-box agree">
            <b>{t('mostSides')}:</b> {pick(agreed as unknown as Rec, 'text')}
          </p>
        )}
        {one && (
          <p className="av1-box one">
            <b>{t('oneSideOnly')} ({names.camp(one.asserted_by[0])}):</b> {pick(one as unknown as Rec, 'claim')}
          </p>
        )}
      </div>
    )
  }
}

