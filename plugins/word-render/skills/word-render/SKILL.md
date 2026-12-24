---
name: word-render
description: Render a DOCX to per-page PNGs with Microsoft Word first, falling back to a local LibreOffice, and record which renderer produced the pages. Use when Word fidelity is required, when a user asks to prefer Word over LibreOffice, when checking which renderer a DOCX will get, or when another skill needs Word-first render evidence.
---

# Word-first DOCX rendering

This skill chooses the renderer and produces the page images for visual QA. Author or edit the DOCX itself with the `docx` skill when one is listed (for example `document-skills:docx` or `anthropic-skills:docx`), otherwise with `python-docx`.

The entry point is `${CLAUDE_SKILL_DIR}/scripts/render_docx.py`. It needs only the Python standard library (3.9+), so run it with `python3`; on Windows use `python` or `py -3` when `python3` is absent.

## Workflow

1. **Check the route.** Run the probe and read its JSON.

   ```text
   python3 "${CLAUDE_SKILL_DIR}/scripts/render_docx.py" --check-only
   ```

   On Windows and macOS the probe exports a real blank document to PDF through Word, so `Renderer: "word"` proves Word works here, beyond being installed. `Renderer: "libreoffice"` with `FallbackAvailable: true` means the fallback will render. Done when you can state the renderer this DOCX will get and, for a fallback, its `Reason`.

2. **Render the final DOCX.** Add `--emit-pdf` when the PDF is needed for QA.

   ```text
   python3 "${CLAUDE_SKILL_DIR}/scripts/render_docx.py" "/path/document.docx" \
     --output-dir "/path/rendered" --emit-pdf
   ```

   The output directory receives `page-<N>.png`, the optional PDF, and `render-evidence.json`. Each render first removes the `page-<N>.png` files and `render-evidence.json` already there, and only those, so use a separate directory for each document whose pages you still need. After a failed render, no `render-evidence.json` from an earlier one is left.

3. **Read `render-evidence.json`.** `Renderer: "word"` is the only proof of a Word render. `Renderer: "libreoffice"` is a successful fallback: `FallbackReason` says why Word was not used and `WordAttemptError` holds the failure when Word was tried first.

4. **Inspect every page.** Open each file listed in `Pages` with the Read tool at full size. Done when every listed page has been viewed and your report names the final renderer, the page count, and any fallback reason. An exit code of 0 is evidence that files exist, and the pages are what you inspect. Render artifacts stay internal QA unless the user asks for them.

## Options

| Option | Use |
| --- | --- |
| `--work-dir <dir>` | One persistent folder for every Word probe and temporary document copy, so Word needs folder access once. Pass `~/.claude/tmp/word-render` when a caller needs the same approved folder on Windows and macOS. Each render removes the temporary files it created. On macOS they sit directly in the folder, because Word for Mac asks for access again for every new subfolder, and each render also removes `codex-word-job-*` files there that are over a day old. Without it, macOS uses `WORD_RENDER_TEMP_DIR`, then `~/.claude/tmp/word-render`. |
| `--fallback-policy auto\|allow\|deny` | `auto` (default) and `allow` permit LibreOffice after Word is unavailable or fails. `deny` stops with the stable `[WORD_RENDER_BLOCKED]` error before LibreOffice runs. |
| `--soffice <path>` | Pin the LibreOffice executable (or set `SOFFICE_PATH`). A pinned path that does not exist disables the fallback. |
| `--dpi <72-600>` | PNG resolution, default 180. |

`PDFTOPPM_PATH` pins the `pdftoppm` executable that both routes use for PNG pages.

| Environment | Selected renderer |
| --- | --- |
| Interactive Windows + Word COM + `pdftoppm` | Word COM |
| Interactive macOS + Word + Automation permission + `pdftoppm` | Word for Mac AppleScript |
| Linux, CI, container, SSH or headless session, or a Word failure | LibreOffice (`soffice --headless`) + `pdftoppm` |

The fallback runs LibreOffice in a throwaway profile, so the user's own LibreOffice settings and any open LibreOffice window stay untouched. `scripts/render_with_word.ps1` is the Windows adapter that `render_docx.py` calls; use `render_docx.py` for normal work.

## Permissions and limits

- **macOS first run.** The system asks once to let the terminal or Claude app control Microsoft Word (Automation) and to let Word open the work directory. Ask the user to approve both, then rerun the same command.
- **A blocked command is a permission problem, separate from Word being unavailable.** When the Bash sandbox blocks `osascript`, Word, or the work directory (for example "Not authorized to send Apple events" or an access-denied path), rerun the same command with the sandbox disabled, which asks the user for approval. Report Word as unavailable only after the unsandboxed probe fails.
- **Word automation belongs to a logged-in interactive desktop.** In CI, containers, SSH sessions, and scheduled or headless runs, let the probe select the LibreOffice fallback.
- **Installs need the user's approval.** When Word is unusable and `FallbackAvailable` is `false`, name what is missing (LibreOffice, or `pdftoppm` from Poppler) and stop the render step there.
- **Name the renderer.** Final QA notes always state the renderer that produced the inspected pages.
