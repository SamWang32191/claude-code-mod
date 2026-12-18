## Shipping

These hold for mods and skill plugins alike.

Done means `bun run test` exits 0. `.githooks/pre-push` runs it before every push; a fresh clone turns it on with `git config core.hooksPath .githooks`.

Ship every change to a mod or skill plugin with a bumped `version` in its `plugin.json`: installed copies stay on their cached version until it changes. `bun run test` compares each folder against the branch's merge-base with `origin/main`.

## Mods

This repo overrides plugin-authoring's theme recipe: colors live in palette files, and `bun run gen` bakes each into a `colors.gen.ts` that the hooks module imports. A mod with one theme has `mods/<mod>/palette.ts` → `hooks/colors.gen.ts`; a mod with several has `mods/<mod>/palettes/<theme>.ts` → `hooks/themes/<theme>/colors.gen.ts`. `tools/make-colors.js` is the repo's single copy and runs only at gen time; when Claude Code updates, refresh it from the plugin-authoring skill folder and rerun `bun run gen`.

A scene that is slow to assemble is baked the same way: `mods/<mod>/scenes/<theme>.ts` default-exports a function returning the SVG, and `bun run gen` writes it to `hooks/themes/<theme>/scene.gen.ts`.

In `theme-switcher`, a theme is its palette plus `hooks/themes/<theme>/theme.ts`, registered in `hooks/themes/index.ts`; `hooks/register.tsx` names no theme. A theme that plays a GPU shader over its scene wraps it in its own folder and hands the wrapper to `scene.play`; the SVG underneath is what shows wherever the shader does not play, and on desktop it also shows first, until the shader is ready. `scene.draw` is told the surface, so a theme picks per surface: a finished picture where no shader plays (mobile), or a plain ground on desktop so the handoff to the shader does not show (see `docs/adr/0001`).

Mod tests live in `mods/<mod>/tests/` and import only files inside that mod's folder; repo checks live in `tests/`.

## Skill plugins

`plugins/<plugin>/` holds skills adapted from another author's Codex skills; each plugin's `README.md` records the upstream commit it is based on, the differences, and the license. Keep files the README calls verbatim byte-identical to upstream, so upstream diffs keep applying.

Python tests live in `plugins/<plugin>/skills/<skill>/tests/`, and `bun run test` runs them too.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `SamWang32191/claude-code-mod`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
