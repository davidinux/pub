# opencode-free-models

OpenCode TUI sidebar plugin that lists **free**, **Go** ($10/mo subscription), and **paid** Zen models with live, task-aware, **cost-aware** recommendations. Companion to [`opencode-stats-for-nerds`](https://github.com/imluckii/opencode-stats-for-nerds) (not bundled).

## What it shows

```
┌──────────────────────────────────────────────┐
│ ★ deepseek-v4-flash  best                     │  green = best overall (cap+cost)
│ task: code — ctx 1M  kwn 2025-05              │
│ $0.14/$0.28/1M  (cap 92  eff 83)             │
│ ◆ nemotron-3-ultra-free  best free            │  yellow = best free (when different)
│ ◇ deepseek-v4-flash  cheapest capable         │  gray = cheapest model ≥70% capability
│ ● mimo-v2.5  best Go                          │  blue = best Go (when Go connected)
└──────────────────────────────────────────────┘

▼ Free Models  9
  1. nemotron-3-ultra-free ★ 92
     ctx 1M  kwn 2026-02  free ✓  (cap 92  eff 100)
  ...
▼ Go Models  28
  1. mimo-v2.5 ● 84
     ctx 262k  kwn 2024-12  Go $60/mo  (cap 42  eff 83)
▼ Paid Models  90
  1. deepseek-v4-flash ★ 87
     ctx 1M  kwn 2025-05  $0.14/$0.28/1M  (cap 92  eff 83)
```

Counts are live and reflect every entry in the section; the Free count includes
the `zen-free/*` anonymous twins.

- **Live free detection** — reads provider/model `cost` (zero-cost → free). If Zen makes a free model paid, it moves to Paid automatically.
- **Task-aware** — classifies your last prompt (`long context` / `speed` / `reasoning` / `code` / `general`) + current context usage (>150k → long context) via the session messages. Updates on message/usage events and on idle (V1: `message.updated` / `message.part.updated`; V2: `session.execution.started` / `session.usage.updated` / `session.idle`).
- **Cost-aware ranking** — `combinedScore = capabilityScore × 0.4 + costScore × 0.6`. Free models ranked by capability only (all cost 0). Go and Paid ranked by context tier, then combined score. This prevents expensive models (GPT 6 Luna at $0.20/$0.75) from being recommended over cheaper alternatives (DeepSeek V4 Flash at $0.14/$0.28, 4x more context) when both can do the job.
- **Context tier first** — every list sorts models with ≥1M context before smaller-context models, and `pickBest` applies the same rule. A 1M-context model can therefore win over a cheaper model outside that tier; the gray "cheapest capable" badge surfaces the cheaper alternative.
- **Cost scoring** — `costScore = 1/(1 + avgCostPer1M)`. Free = 1.0, Go (subscription) = 0.83, Paid $0.14 = 0.83, Paid $5.00 = 0.17, Paid $10.00 = 0.03.
- **Per-tier picks** — `pickBest(task, list)`, with the context tier applied first:
  - `long context` → highest ctx (within 20% of max), then combined score
  - `speed` → `*flash*`, then combined score
  - `reasoning` → `reasoning:true`, then combined score
  - `code` → `*code*`, then combined score
- **Cheapest capable** — among models with capability ≥ 70% of bestOverall, picks the lowest-cost one. Shown as a separate gray badge only when it differs from best overall.
- **Go tier** (`provider === "opencode-go"`, `$10/mo` sub) — own section with per-model monthly caps (`GO_LIMITS`: $60/$30/$15, post DeepSeek 4x promo). Before subscribing, shows `/connect → OpenCode Go ($10/mo) to unlock`.
- **Dual free-tier access** — `zen-free/*` anon twins (score/ctx inherited from `opencode/*` twin, keyed sorts first on ties). When keyed free is rate-limited, switch to the anon twin.

## OpenCode V2

The published `tui.tsx` and `exports["./tui"]` remain the V1 plugin. The native V2 port is kept separately at
[`v2/tui.tsx`](v2/tui.tsx), so using it does not break V1 consumers.

For V2, copy the V2 entrypoint into its own plugin directory:

```bash
mkdir -p ~/.config/opencode/plugins-v2/free-models
cp v2/tui.tsx ~/.config/opencode/plugins-v2/free-models/tui.tsx
```

Add that **directory** as a `plugins` entry in `~/.config/opencode/cli.json`:

```json
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "plugins": [
    "file:///absolute/path/to/.config/opencode/plugins-v2/free-models"
  ]
}
```

Use an absolute `file://` URL to the directory, not directly to `tui.tsx`. The V2 entrypoint imports
`@opencode/plugin/tui`; install the `@opencode/plugin` version matching the V2 binary in
`~/.config/opencode/package.json`. V2 provides its own OpenTUI runtime.

## Install (private, `file://` workaround)

opencode 1.17.10–1.18.x has a known bug where npm-spec TUI plugins fail to render `sidebar_content` (#33884, #34050) — the plugin loads an isolated `@opentui/solid`. The reliable fix is a `file://` path outside `node_modules` (which runs through the Solid transform and is bridged to the host renderer).

```bash
mkdir -p ~/.config/opencode/plugins
cp tui.tsx ~/.config/opencode/plugins/free-models.tsx

# then in ~/.config/opencode/tui.json
{
  "$schema": "https://opencode.ai/tui.json",
  "plugin": [
    "file:///home/<you>/.config/opencode/plugins/free-models.tsx",
    "file:///home/<you>/.config/opencode/plugins/stats-for-nerds.tsx"
  ]
}

# deps for local file plugins (host provides @opentui/solid)
# add to ~/.config/opencode/package.json:
# { "dependencies": { "@opencode-ai/plugin": "^1.14.33", "solid-js": "^1.9.12" } }
cd ~/.config/opencode && npm install --no-audit --no-fund
# restart opencode
```

For npm distribution instead, publish this package and use `"opencode-free-models"` in `tui.json: plugin` — the `exports["./tui"]` entry above is already set.

## For maintainers and AI agents

- `npm install` then `npm test` and `npm run typecheck`; tests cover the pure ranking/task logic and the typecheck covers both entrypoints against the V1 and V2 plugin APIs.
- `npm pack --dry-run` should include both `tui.tsx` and `v2/tui.tsx`.
- [`AGENTS.md`](AGENTS.md) contains repository-specific instructions and V1/V2 boundaries.
- [`V2-PORT.md`](V2-PORT.md) records the V2 API assumptions and verification checklist.
- [`llms.txt`](llms.txt) is a compact documentation index.

## Companion

- `opencode-stats-for-nerds` (public, by imluckii) — token/context/cost/speed panel. Not included here; install separately.

## License

MIT
