// The bar itself, drawn on the surface: a toggle, the percentage, then the stacked bar.
// Clicking the toggle (or anywhere on the bar) opens a legend under it naming every
// slice with its share, in its colour; clicking again closes it.
//
// Segments are flex Boxes whose flexGrow is their token count, so the bar fills whatever
// width the region is laid out at and each segment's share is exact (no text glyphs to
// count or to be cut off with an ellipsis).
import type { ClientModule } from 'claude-code'

export type BarSeg = { tokens: number; color: string; label: string; isUsed: boolean }
export type BarProps = { segs: BarSeg[]; window: number; pct: string; pctColor: string; width: number }
type BarState = { isOpen: boolean }

const GLYPH_FREE = '─'
const GLYPH_KEY = '■'
const TOGGLE_COLS = 2 // the arrow plus one space
const PCT_COLS = 5 // "100%" plus one space

const Bar: ClientModule<BarProps, BarState> = (props, surface) => {
  const { Box, Text } = surface.elements
  const p = props
  if (surface.state === undefined) {
    let isOpen = false
    // Toggle on a press in the bar's row (row 0); presses in the legend leave it open.
    surface.onPointer(ev => {
      if (ev.type !== 'down' || ev.button !== 'left' || ev.y !== 0) return
      isOpen = !isOpen
      surface.setState({ isOpen })
    })
    surface.setState({ isOpen: false })
  }
  const isOpen = surface.state?.isOpen === true

  const cols = surface.columns > 0 ? surface.columns : p.width
  const barCols = Math.max(1, cols - TOGGLE_COLS - PCT_COLS)
  const sum = p.segs.reduce((a, s) => a + s.tokens, 0)
  const total = Math.max(sum, p.window)
  const fill = GLYPH_FREE.repeat(barCols)
  const bar = (
    <Box flexDirection="row" height={1}>
      <Box width={TOGGLE_COLS} flexShrink={0}>
        <Text dimColor wrap="clip">{isOpen ? '▾' : '▸'}</Text>
      </Box>
      <Box width={PCT_COLS} flexShrink={0}>
        <Text bold color={p.pctColor} wrap="clip">{p.pct}</Text>
      </Box>
      <Box flexDirection="row" flexGrow={1} height={1} overflow="hidden">
        {p.segs.map(s =>
          s.isUsed ? (
            <Box width={0} minWidth={1} flexGrow={s.tokens} height={1} backgroundColor={s.color} />
          ) : (
            <Box width={0} flexGrow={s.tokens} flexShrink={1} height={1} overflow="hidden">
              <Text color={s.color} wrap="clip">{fill}</Text>
            </Box>
          ),
        )}
        {total > sum ? (
          <Box width={0} flexGrow={total - sum} height={1} overflow="hidden">
            <Text color="#808080" wrap="clip">{fill}</Text>
          </Box>
        ) : null}
      </Box>
    </Box>
  )
  if (!isOpen) return bar

  // The legend: one entry per slice, wrapping onto as many rows as the width needs.
  return (
    <Box flexDirection="column">
      {bar}
      <Box flexDirection="row" flexWrap="wrap" columnGap={2} paddingLeft={TOGGLE_COLS}>
        {p.segs.map(s => (
          <Text wrap="clip">
            <Text color={s.color}>{`${GLYPH_KEY} `}</Text>
            <Text>{s.label}</Text>
          </Text>
        ))}
      </Box>
    </Box>
  )
}

export default Bar
