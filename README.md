# context-bar-slim

Your Claude Code context window as a single slim line above the prompt: the percentage
used, then a stacked bar with one colour per category (system prompt, tools, memory,
messages, ...), free space and the autocompact buffer. Click the ▸ toggle (or anywhere on
the bar) to open a legend listing every slice and its share.

## Fork of context-bar

This is a fork of [**context-bar**](https://github.com/hamzafer/claude-code-mods/tree/main/mods/context-bar)
by [Hamza Zafar](https://github.com/hamzafer), from his
[claude-code-mods](https://github.com/hamzafer/claude-code-mods) collection, used under the
MIT License. All credit for the original design and the context breakdown goes to him.

What this fork changes:

- **One line.** The bar and percentage only; no token counts or compaction marker row.
- **Fills the available width.** Segments are flex boxes sized by token share, so the bar
  stays proportional at any window width and is never cut off with an ellipsis.
- **Click-to-open legend** instead of the per-segment hover label.

## Install

```
/plugin marketplace add Kromatic-Innovation/context-bar-slim
/plugin install context-bar-slim@context-bar-slim
```

Restart Claude Code (or start a new session) to load it.

## Use

- `/context-bar-slim` shows or hides the bar; the choice is remembered across sessions.
- The bar refreshes after each turn, after compaction and after `/clear`.
- Colour of the percentage: green below 70% of the compaction point, yellow to 90%, red above.
- `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` is respected when computing the compaction point.

On surfaces without interactive drawing (VS Code, mobile) the same bar is drawn as text,
without the legend.

## License

MIT. See [LICENSE](LICENSE): the original copyright (Hamza Zafar) and the notice for this
fork's modifications (Kromatic Innovation) both apply.
