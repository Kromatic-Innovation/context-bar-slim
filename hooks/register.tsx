// Context Bar (slim): one row above the prompt, the context window as a stacked bar plus a
// percentage. Clicking the bar opens a legend of every slice's share (bar-client.tsx).
// Slim fork of hamzafer/claude-code-mods context-bar 0.1.6 (MIT). /context-bar-slim shows or hides it.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Reading, Slice } from '../types'
import type { BarProps } from './bar-client'

const MIN_WIDTH = 20
const PALETTE = ['#7aa2f7', '#7dcfff', '#bb9af7', '#9ece6a', '#e0af68', '#f7768e', '#73daca', '#ff9e64', '#c0caf5']
const MESSAGES = '#d97757'
const GREY = '#808080'
const GLYPH = { used: '█', free: '─', buffer: '░' } as const

const reading = atom({ plugin: 'context-bar-slim', key: 'reading' } as const, null as Reading | null)
const isHidden = atom({ plugin: 'context-bar-slim', key: 'isHidden' } as const, false)

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await $.command.register({ name: 'context-bar-slim', description: 'Show or hide the one-line context bar' }).catch(() => {})
    const hidden = (await $.store.get('isHidden').catch(() => undefined)) === true
    await update($, isHidden, () => hidden)
    void refresh($).catch(() => {})
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) await refresh($).catch(() => {})
    return r
  })

  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId && 'messages' in r) void refresh($).catch(() => {})
    return r
  })

  on('session.end', async ($, e, next) => {
    const r = await next(e)
    if (e.reason !== 'clear') return r
    await update($, reading, () => null)
    const left = next.budget.remainingMs
    try {
      $.clock.after(Number.isFinite(left) ? left : 0, () => void refresh($).catch(() => {}))
    } catch {
      // no clock: the next turn refreshes
    }
    return r
  })

  on('command.run', { command: 'context-bar-slim' }, async $ => {
    const hidden = await update($, isHidden, h => !h)
    await $.store.set('isHidden', hidden).catch(() => {})
    if (!hidden) await refresh($).catch(() => {})
    return { text: hidden ? 'Context bar hidden. /context-bar-slim shows it again' : 'Context bar on' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, reading)
    if (e.props.hasSurvey || (await read($, isHidden)) || !r) return next(e)
    const els = $.ui.resolve(e)

    const level = r.compactsAt ? r.total / r.compactsAt : r.total / r.window
    const pctColor = level >= 0.9 ? 'red' : level >= 0.7 ? 'yellow' : 'green'
    const pct = `${r.percent}%`
    // The Client fills the row (width="100%") and sizes itself from its laid-out region;
    // `width` is only the fallback text bar's size and the too-narrow gate.
    const width = e.props.bodyColumns - 4
    if (width - pct.length < MIN_WIDTH) return next(e)
    const props: BarProps = {
      segs: r.slices.map(s => ({
        tokens: s.tokens,
        color: s.color,
        isUsed: s.kind === 'used',
        label: `${s.name} ${share(s.tokens, r.window)}`,
      })),
      window: r.window,
      pct,
      pctColor,
      width,
    }
    if ('Client' in els) {
      const { Client } = els
      return <Client key="context-bar-slim" module="./bar-client.tsx" props={props} width="100%" />
    }
    // Surfaces without Client (VS Code, mobile): the same bar, no hover.
    const { Text } = els
    return (
      <Text wrap="truncate-end">
        <Text bold color={pctColor}>{`${pct} `}</Text>
        {cells(r, width - pct.length - 1).map(c => (
          <Text color={c.color}>{c.text}</Text>
        ))}
      </Text>
    )
  })
}

// /context's breakdown, estimated locally (no token-count calls).
async function refresh($: EngineInterface) {
  if (await read($, isHidden)) return
  const usage = await $.session.usage({ breakdown: 'summary' })
  const b = usage.context.breakdown
  if (!b || !(b.rawMaxTokens > 0)) return
  const pct = await $.env.get('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE').catch(() => undefined)
  await update($, reading, () => toReading(b, pct ? parseFloat(pct) : undefined))
}

const AUTOCOMPACT_BUFFER = 13_000
export function compactPoint(threshold: number, pctOverride?: number) {
  if (!(pctOverride !== undefined && pctOverride > 0 && pctOverride <= 100)) return threshold
  return Math.min(threshold, Math.floor((threshold + AUTOCOMPACT_BUFFER) * (pctOverride / 100)))
}

export function toReading(b: {
  categories: { name: string; tokens: number; color: string; kind: string }[]
  totalTokens: number
  rawMaxTokens: number
  percentage: number
  autoCompactThreshold?: number
  isAutoCompactEnabled: boolean
}, pctOverride?: number): Reading {
  const slices: Slice[] = b.categories
    .filter(c => c.kind !== 'deferred' && c.tokens > 0)
    .map(c => ({ name: c.name.toLowerCase(), tokens: c.tokens, color: c.color, kind: c.kind as Slice['kind'] }))
  const order = { used: 0, free: 1, buffer: 2 }
  slices.sort((x, y) => order[x.kind] - order[y.kind])
  let n = 0
  for (const s of slices) {
    s.color = s.kind !== 'used' ? GREY : s.name === 'messages' ? MESSAGES : PALETTE[n++ % PALETTE.length]!
  }
  return {
    slices,
    total: b.totalTokens,
    window: b.rawMaxTokens,
    percent: b.percentage,
    compactsAt: b.isAutoCompactEnabled && b.autoCompactThreshold !== undefined
      ? compactPoint(b.autoCompactThreshold, pctOverride)
      : undefined,
  }
}

// The bar as runs of cells: each slice gets its share of `width`, a used one at least one cell.
export function cells(r: Reading, width: number) {
  const sizes = r.slices.map(s => Math.max(s.kind === 'used' ? 1 : 0, Math.round((s.tokens / r.window) * width)))
  let diff = width - sizes.reduce((a, x) => a + x, 0)
  const isUsed = (i: number) => r.slices[i]!.kind === 'used'
  const order = r.slices.map((_, i) => i).sort((a, b) => Number(isUsed(a)) - Number(isUsed(b)) || sizes[b]! - sizes[a]!)
  for (const i of order) {
    if (diff === 0) break
    const size = Math.max(isUsed(i) ? 1 : 0, sizes[i]! + diff)
    diff -= size - sizes[i]!
    sizes[i] = size
  }
  return r.slices.map((s, i) => ({ color: s.color, text: GLYPH[s.kind].repeat(sizes[i]!) })).filter(c => c.text !== '')
}

export function tokens(x: number) {
  if (x >= 1_000_000) return `${+(x / 1_000_000).toFixed(x % 1_000_000 === 0 ? 0 : 1)}M`
  if (x >= 10_000) return `${Math.round(x / 1000)}k`
  if (x >= 1000) return `${+(x / 1000).toFixed(1)}k`
  return String(x)
}

export function share(x: number, window: number) {
  const p = (x / window) * 100
  if (p > 0 && p < 0.1) return '<0.1%'
  return `${p >= 10 ? Math.round(p) : +p.toFixed(1)}%`
}
