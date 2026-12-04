## Mods

This repo overrides plugin-authoring's theme recipe: a mod's colors live in `mods/<mod>/palette.ts`, and `bun run gen` bakes them into `hooks/colors.gen.ts`, which the hooks module imports. `tools/make-colors.js` is the repo's single copy and runs only at gen time; when Claude Code updates, refresh it from the plugin-authoring skill folder and rerun `bun run gen`.

Mod tests live in `mods/<mod>/tests/` and import only files inside that mod's folder; repo checks live in `tests/`. Done means `bun run test` exits 0.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `SamWang32191/claude-code-mod`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
