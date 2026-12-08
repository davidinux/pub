# V2 port notes

## Purpose and status

`v2/tui.tsx` is the native V2 port of the V1 plugin in the package-root
`tui.tsx`. The V1 entrypoint and `exports["./tui"]` remain unchanged for
existing V1 users. The V2 source is shipped separately to avoid silently
breaking that public interface.

The port has been exercised with OpenCode V2.4.6. Keep the installed
`@opencode/plugin` version aligned with the V2 CLI when testing.

## API differences that matter

- V1 plugin shape: `TuiPlugin` and `api.slots.register(...)`.
- V2 plugin shape: `Plugin.define({ id, setup(context) { ... } })` and
  `context.ui.slot({ append: "sidebar.content", render })`.
- V1 model access treated models as nested under each provider. V2 exposes
  provider and model collections separately; the port syncs and reads
  `context.data.location.model`.
- V2 `ModelInfo.cost` is an array, and release time is
  `model.time.released` (milliseconds). The plugin normalizes these for
  ranking and display.
- V2 `session.message.list()` returns flat message variants. Assistant data is
  under `type`, `tokens`, `model`, `time`, and `content`; user text is under
  `text`. The V1 `info.role` / `parts` assumptions are not valid for V2.
- V2 session events use `data.sessionID`, not V1's `properties.sessionID`.
  The port refreshes on `session.execution.started`, `session.usage.updated`,
  and `session.idle`; there is no V2 `message.updated` /
  `message.part.updated` event.
- `ModelInfo.capabilities` does not expose reasoning in V2. The port reads the
  runtime/catalog `capabilities.reasoning` marker when present, then falls back
  to `compatibility.reasoningField` / `compatibility.requireReasoning`. Do not
  infer reasoning from `variants`.

## Local V2 loading

Install the V2 SDK in the OpenCode config directory, using the same version as
the V2 CLI. Copy `v2/tui.tsx` into its own local plugin directory as `tui.tsx`,
then configure `cli.json` with an absolute `file://` URL to that directory.
Do not point the V2 config directly at the `.tsx` file: the local V2 resolver
expects a directory entrypoint.

The port uses OpenCode's provided OpenTUI runtime; do not install a second
`@opentui/solid` or `@opentui/core` runtime just to load it. The package's
`devDependencies` install the V2 SDK and OpenTUI packages only so
`npm run typecheck` can resolve types; they are not bundled into the plugin.

## Model selection behavior

The score combines capability and estimated cost; Free models are ordered by
capability, while Go and Paid models sort by context tier (≥1M first) and then
by combined score. `pickBest` uses the same tier-first rule. OpenCode Go
monthly caps are a hand-maintained lookup in `GO_LIMITS`; update it when
verified cap data changes. The Go upsell is shown when no Go models are
available.

When model data is empty, the V2 panel syncs provider/model data and shows an
empty state after loading finishes instead of leaving a permanent loading
label.

## Verification checklist

1. Confirm the V2 binary and `@opencode/plugin` versions match. The package's
   `devDependencies` pin the V2 SDK used by `npm run typecheck`; bump them with
   the CLI.
2. Confirm `cli.json` points at the local plugin directory (not the source
   file).
3. Run `npm install && npm test && npm run typecheck` and `npm pack --dry-run`.
4. Start V2 in a session and check the sidebar lists Free, Go, and Paid model
   categories as applicable.
5. Confirm the model counts and prices against the active provider/model
   catalog before changing ranking rules.
