# Agent instructions

This package contains two deliberately separate OpenCode TUI plugin
implementations. Read this file before changing plugin code.

For orientation, read `README.md` next, then `V2-PORT.md`, then inspect the
entrypoint for the version being changed.

## Keep V1 and V2 separate

- `tui.tsx` is the published V1 entrypoint. `package.json` exports it as
  `./tui` and it uses `@opencode-ai/plugin/tui`. Do not replace it with V2 code.
- `v2/tui.tsx` is the native V2 port. It uses `@opencode/plugin/tui` and the
  V2 `Plugin.define` / `usePlugin` API. Keep V2-specific changes there.
- V1 and V2 are tested/loaded by different clients. Avoid shared imports or
  changes that make either entrypoint depend on the other API.

## V2 implementation facts

- Provider metadata and models are separate collections. Read models with
  `context.data.location.model.list(location)` and sync with
  `context.data.location.model.sync(location)`; `ProviderInfo` does not expose
  a `.models` map.
- V2 model costs are arrays of cost tiers. `ModelInfo.time.released` is a
  timestamp in milliseconds.
- V2 session messages are flat `SessionMessageInfo` objects (`type`, `tokens`,
  `model`, `time`, `content`), not V1 `{ info, parts }` records. Guard unknown
  entries when reading cached data.
- For a local V2 TUI plugin, use a directory containing `tui.tsx` as the
  configured `file://` target. Keep the package/API version aligned with the
  V2 CLI. The host provides its OpenTUI runtime.

## Before changing or publishing

- Preserve the existing V1 `tui.tsx` API and package export.
- Keep machine-specific paths, credentials, prompts, and provider secrets out
  of this repository.
- Run `npm install`, `npm test`, and `npm run typecheck` before publishing;
  `tsconfig.json` covers both entrypoints. The V2 SDK devDependencies must
  match the V2 CLI.
- Run `npm pack --dry-run` and confirm that both `tui.tsx` and `v2/tui.tsx` are
  included.
- When changing V2 model or message handling, check the V2
  `@opencode/client` types rather than assuming the V1 shape.

See [V2-PORT.md](V2-PORT.md) for the port notes and [README.md](README.md) for
installation examples.
