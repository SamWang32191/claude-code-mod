#!/usr/bin/env python3
"""Render DOCX files with Word when an interactive platform can prove it.

This is the portable entry point for the Claude Code copy of the
``word-render`` skill.  Windows delegates to the local PowerShell Word adapter,
macOS uses Word's AppleScript interface, and every unsupported or failed Word
path converts with a locally installed LibreOffice (``soffice --headless``)
followed by ``pdftoppm``.  It uses only the Python standard library.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence


@dataclass(frozen=True)
class WordCapability:
    """Whether the complete Word-to-PNG route is safe and usable."""

    available: bool
    backend: str
    version: str | None
    converter_path: str | None
    reason: str | None = None
    pdf_export_available: bool | None = None
    reason_code: str | None = None


@dataclass(frozen=True)
class RenderPlan:
    renderer: str
    backend: str
    fallback_reason: str | None = None


WINDOWS_BACKEND = "word-com"
MACOS_BACKEND = "word-mac-applescript"
LIBREOFFICE_BACKEND = "libreoffice-headless"
LIBREOFFICE_TIMEOUT_SECONDS = 300.0
MACOS_PDF_SETTLE_TIMEOUT_SECONDS = 30.0
MACOS_PDF_SETTLE_POLL_SECONDS = 0.1
MACOS_JOB_FILE_PREFIX = "codex-word-job-"
# Word can finish a job's PDF after its render stopped waiting for it, and then nothing
# removes that file.  No single render takes a day, so job files that old belong to none.
MACOS_STALE_JOB_FILE_SECONDS = 24 * 60 * 60


MACOS_WORD_EXPORT_SCRIPT = r'''on run argv
set sourceFile to POSIX file (item 1 of argv)
set pdfFile to item 2 of argv
tell application "Microsoft Word"
    set display alerts to alerts none
    open sourceFile
    set sourceDocument to active document
    save as sourceDocument file name pdfFile file format format PDF
    close sourceDocument saving no
end tell
end run'''


MACOS_WORD_PROBE_SCRIPT = r'''on run argv
set pdfFile to item 1 of argv
tell application "Microsoft Word"
    set wordVersion to version
    set display alerts to alerts none
    set probeDocument to make new document
    set content of text object of probeDocument to "Codex Word renderer capability probe."
    save as probeDocument file name pdfFile file format format PDF
    close probeDocument saving no
end tell
return wordVersion
end run'''


class RenderError(RuntimeError):
    """A render operation could not produce a complete set of page images."""


def policy_error(code: str, message: str) -> RenderError:
    """Return a stable, human-readable error for strict callers to classify."""

    return RenderError(f"[{code}] {message}")


def is_windows(platform_name: str) -> bool:
    return platform_name.lower().startswith("win")


def is_macos(platform_name: str) -> bool:
    return platform_name.lower() in {"darwin", "macos", "mac"}


def choose_renderer(
    platform_name: str,
    word_capability: WordCapability,
    soffice_path: str | None,
) -> RenderPlan:
    """Select the supported route without invoking an external renderer."""

    if is_windows(platform_name) and word_capability.available:
        return RenderPlan(renderer="word", backend=WINDOWS_BACKEND)
    if is_macos(platform_name) and word_capability.available:
        return RenderPlan(renderer="word", backend=MACOS_BACKEND)

    if is_windows(platform_name) or is_macos(platform_name):
        reason = word_capability.reason or "Word PNG rendering is unavailable."
    else:
        reason = "Word automation is not a supported renderer on this platform."
    if soffice_path is None:
        reason += " LibreOffice (soffice) could not be located."
    return RenderPlan(
        renderer="libreoffice",
        backend=LIBREOFFICE_BACKEND,
        fallback_reason=reason,
    )


def find_executable(name: str, explicit_path: str | None = None) -> str | None:
    if explicit_path:
        candidate = Path(explicit_path).expanduser()
        if candidate.is_file():
            return str(candidate.resolve())
        return None
    return shutil.which(name)


def run_command(
    command: Sequence[str],
    timeout: float | None = None,
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        list(command),
        check=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
    )


def format_command_failure(label: str, result: subprocess.CompletedProcess[str]) -> str:
    details = (result.stderr or result.stdout or "no diagnostic output").strip()
    return f"{label} failed with exit code {result.returncode}: {details}"


def wait_for_nonempty_file(
    path: Path,
    timeout_seconds: float = MACOS_PDF_SETTLE_TIMEOUT_SECONDS,
    poll_seconds: float = MACOS_PDF_SETTLE_POLL_SECONDS,
) -> bool:
    """Wait briefly for an asynchronously published file to become visible."""

    deadline = time.monotonic() + timeout_seconds
    while True:
        try:
            if path.is_file() and path.stat().st_size > 0:
                return True
        except OSError:
            pass

        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return False
        time.sleep(min(poll_seconds, remaining))


def format_missing_pdf(label: str, result: subprocess.CompletedProcess[str], pdf_path: Path) -> str:
    details = (result.stderr or result.stdout or "no diagnostic output").strip()
    timeout = f"{MACOS_PDF_SETTLE_TIMEOUT_SECONDS:g}"
    return (
        f"{label} completed with exit code 0 but did not produce a non-empty PDF at "
        f"{pdf_path} within {timeout} seconds: {details}"
    )


def probe_windows_word(script_dir: Path, work_dir: Path | None = None) -> WordCapability:
    adapter = script_dir / "render_with_word.ps1"
    shell = find_executable("pwsh") or find_executable("powershell")
    if not adapter.is_file():
        return WordCapability(False, WINDOWS_BACKEND, None, None, "Windows Word adapter was not found.")
    if not shell:
        return WordCapability(False, WINDOWS_BACKEND, None, None, "PowerShell was not found.")

    command = [shell, "-NoProfile", "-File", str(adapter), "-CheckOnly"]
    if work_dir is not None:
        command.extend(["-WorkDir", str(work_dir)])
    result = run_command(command)
    if result.returncode != 0:
        return WordCapability(False, WINDOWS_BACKEND, None, None, format_command_failure("Word capability probe", result))
    try:
        payload = json.loads(result.stdout)
    except json.JSONDecodeError:
        return WordCapability(False, WINDOWS_BACKEND, None, None, "Word capability probe did not return JSON.")

    pdf_export = bool(payload.get("WordPdfExport"))
    png_render = bool(payload.get("WordPngRender"))
    converter_path = payload.get("PdfToPpmPath")
    return WordCapability(
        available=png_render,
        backend=WINDOWS_BACKEND,
        version=payload.get("WordVersion"),
        converter_path=converter_path,
        reason=payload.get("Reason"),
        pdf_export_available=pdf_export,
        reason_code=payload.get("ReasonCode"),
    )


def macos_word_export_command(source_path: Path, pdf_path: Path) -> list[str]:
    """Return an argument-safe osascript invocation for a source/PDF pair."""

    return ["osascript", "-e", MACOS_WORD_EXPORT_SCRIPT, str(source_path), str(pdf_path)]


def macos_word_probe_command(pdf_path: Path) -> list[str]:
    return ["osascript", "-e", MACOS_WORD_PROBE_SCRIPT, str(pdf_path)]


def macos_word_work_dir(work_dir: Path | None = None) -> Path:
    """Return the persistent folder used for every Word for Mac operation."""

    if work_dir is not None:
        return work_dir.expanduser().resolve()
    configured = os.environ.get("WORD_RENDER_TEMP_DIR")
    if configured:
        return Path(configured).expanduser().resolve()
    return (Path.home() / ".claude" / "tmp" / "word-render").resolve()


def probe_macos_word(work_dir: Path | None = None) -> WordCapability:
    osascript = find_executable("osascript")
    converter = find_executable("pdftoppm", os.environ.get("PDFTOPPM_PATH"))
    if not osascript:
        return WordCapability(False, MACOS_BACKEND, None, converter, "osascript was not found.")

    work_dir = macos_word_work_dir(work_dir)
    try:
        work_dir.mkdir(parents=True, exist_ok=True)
        probe_pdf = work_dir / f".word-render-probe-{os.getpid()}.pdf"
        probe_pdf.unlink(missing_ok=True)
    except OSError as error:
        return WordCapability(
            False,
            MACOS_BACKEND,
            None,
            converter,
            f"Word for Mac work directory is unavailable: {error}",
            pdf_export_available=False,
            reason_code="WORK_DIR_UNAVAILABLE",
        )

    command = macos_word_probe_command(probe_pdf)
    command[0] = osascript
    result = run_command(command)
    version = result.stdout.strip() or None
    pdf_export = result.returncode == 0 and wait_for_nonempty_file(probe_pdf)
    if not pdf_export:
        probe_pdf.unlink(missing_ok=True)
        reason = (
            format_command_failure("Word for Mac capability probe", result)
            if result.returncode != 0
            else format_missing_pdf("Word for Mac capability probe", result, probe_pdf)
        )
        return WordCapability(
            False,
            MACOS_BACKEND,
            version,
            converter,
            reason,
            pdf_export_available=False,
        )

    probe_pdf.unlink(missing_ok=True)
    if not converter:
        return WordCapability(
            False,
            MACOS_BACKEND,
            version,
            None,
            "Word exported PDF, but pdftoppm was not found for PNG QA.",
            pdf_export_available=True,
            reason_code="PDF_CONVERTER_UNAVAILABLE",
        )
    return WordCapability(True, MACOS_BACKEND, version, converter, pdf_export_available=True)


def detect_word_capability(
    platform_name: str,
    script_dir: Path,
    work_dir: Path | None = None,
) -> WordCapability:
    if is_windows(platform_name):
        return probe_windows_word(script_dir, work_dir)
    if is_macos(platform_name):
        return probe_macos_word(work_dir)
    return WordCapability(
        False,
        "unsupported",
        None,
        None,
        "Word automation is not a supported renderer on this platform.",
        pdf_export_available=False,
        reason_code="UNSUPPORTED_PLATFORM",
    )


def well_known_soffice_paths(platform_name: str) -> list[Path]:
    """Install locations LibreOffice uses when ``soffice`` is not on PATH."""

    if is_macos(platform_name):
        return [Path("/Applications/LibreOffice.app/Contents/MacOS/soffice")]
    if is_windows(platform_name):
        roots = [os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)")]
        return [Path(root) / "LibreOffice" / "program" / "soffice.exe" for root in roots if root]
    return []


def resolve_soffice(explicit_path: str | None, platform_name: str = sys.platform) -> str | None:
    """Locate LibreOffice.  A configured path is never replaced by another install."""

    configured = explicit_path or os.environ.get("SOFFICE_PATH")
    if configured:
        return find_executable("soffice", configured)

    for name in ("soffice", "libreoffice"):
        found = shutil.which(name)
        if found:
            return found
    for candidate in well_known_soffice_paths(platform_name):
        if candidate.is_file():
            return str(candidate)
    return None


def libreoffice_version(soffice_path: str) -> str | None:
    """Best-effort engine version for QA records; never fails a render."""

    try:
        result = run_command([soffice_path, "--version"], timeout=30.0)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    return result.stdout.strip() or None


def page_images(output_dir: Path) -> list[Path]:
    """The page-<N>.png files in page order; a file such as page-cover.png is not one."""

    numbered = []
    for path in output_dir.glob("page-*.png"):
        number = path.stem[len("page-") :]
        if number.isascii() and number.isdigit():
            numbered.append((int(number), path.name, path))
    return [path for _, _, path in sorted(numbered)]


def require_pages(output_dir: Path) -> list[Path]:
    pages = page_images(output_dir)
    if not pages:
        raise RenderError("The renderer completed without producing page-<N>.png files.")
    return pages


def remove_earlier_output(output_dir: Path) -> None:
    """Remove the evidence and pages an earlier render attempt left, and no other file."""

    try:
        # Evidence first: without it, a removal that stops halfway cannot pass for a render.
        for path in (output_dir / "render-evidence.json", *page_images(output_dir)):
            path.unlink(missing_ok=True)
    except OSError as error:
        raise RenderError(f"Could not remove earlier output from {output_dir}: {error}") from error


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest().upper()


def write_evidence(output_dir: Path, payload: dict) -> Path:
    evidence_path = output_dir / "render-evidence.json"
    evidence_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return evidence_path


def run_windows_word(
    script_dir: Path,
    source_path: Path,
    output_dir: Path,
    dpi: int,
    emit_pdf: bool,
    work_dir: Path | None = None,
) -> dict:
    adapter = script_dir / "render_with_word.ps1"
    shell = find_executable("pwsh") or find_executable("powershell")
    if not adapter.is_file() or not shell:
        raise RenderError("Windows Word adapter or PowerShell is unavailable.")

    command = [
        shell,
        "-NoProfile",
        "-File",
        str(adapter),
        "-InputPath",
        str(source_path),
        "-OutputDir",
        str(output_dir),
        "-Dpi",
        str(dpi),
    ]
    if work_dir is not None:
        command.extend(["-WorkDir", str(work_dir)])
    if emit_pdf:
        command.append("-EmitPdf")
    result = run_command(command)
    if result.returncode != 0:
        raise RenderError(format_command_failure("Windows Word render", result))

    evidence_path = output_dir / "render-evidence.json"
    if not evidence_path.is_file():
        raise RenderError("Windows Word renderer did not write render-evidence.json.")
    try:
        return json.loads(evidence_path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as error:
        raise RenderError("Windows Word renderer wrote invalid JSON evidence.") from error


def remove_stale_macos_job_files(work_dir: Path) -> None:
    cutoff = time.time() - MACOS_STALE_JOB_FILE_SECONDS
    try:
        candidates = list(work_dir.glob(f"{MACOS_JOB_FILE_PREFIX}*"))
    except OSError:
        return
    for path in candidates:
        try:
            if path.is_file() and path.stat().st_mtime < cutoff:
                path.unlink()
        except OSError:
            pass


def run_macos_word(
    capability: WordCapability,
    source_path: Path,
    output_dir: Path,
    dpi: int,
    emit_pdf: bool,
    work_dir: Path | None = None,
) -> dict:
    if not capability.converter_path:
        raise RenderError("pdftoppm is required for Word for Mac PNG QA.")

    work_dir = macos_word_work_dir(work_dir)
    # Word for Mac asks for access again for every folder it has not opened before, even
    # inside an approved one, but not for new files in an approved folder.  So each job
    # uses uniquely named files directly in the work directory instead of a subdirectory.
    job_name = f"{MACOS_JOB_FILE_PREFIX}{uuid.uuid4().hex}"
    working_source = work_dir / f"{job_name}{source_path.suffix}"
    working_pdf = work_dir / f"{job_name}.pdf"
    output_pdf = output_dir / f"{source_path.stem}.pdf"
    try:
        work_dir.mkdir(parents=True, exist_ok=True)
        remove_stale_macos_job_files(work_dir)
        # copyfile, not copy2: the copy must carry the time it was made, or a source last
        # edited over a day ago would look stale to a render starting while Word reads it.
        shutil.copyfile(source_path, working_source)

        result = run_command(macos_word_export_command(working_source, working_pdf))
        if result.returncode != 0:
            raise RenderError(format_command_failure("Word for Mac render", result))
        if not wait_for_nonempty_file(working_pdf):
            raise RenderError(format_missing_pdf("Word for Mac render", result, working_pdf))

        converter = run_command(
            [
                capability.converter_path,
                "-png",
                "-r",
                str(dpi),
                str(working_pdf),
                str(output_dir / "page"),
            ]
        )
        if converter.returncode != 0:
            raise RenderError(format_command_failure("pdftoppm", converter))
        pages = require_pages(output_dir)
        if emit_pdf:
            shutil.copy2(working_pdf, output_pdf)
        evidence = {
            "Renderer": "word",
            "Backend": MACOS_BACKEND,
            "Platform": sys.platform,
            "WordVersion": capability.version,
            "WorkDir": str(work_dir),
            "Source": str(source_path),
            "SourceSha256": sha256(source_path),
            "Pdf": str(output_pdf) if emit_pdf else None,
            "PageCount": len(pages),
            "Pages": [str(page) for page in pages],
        }
        write_evidence(output_dir, evidence)
        return evidence
    except OSError as error:
        raise RenderError(f"Word for Mac work directory failed: {error}") from error
    finally:
        for working_file in (working_source, working_pdf):
            try:
                working_file.unlink(missing_ok=True)
            except OSError:
                pass


def run_libreoffice_fallback(
    soffice_path: str,
    converter_path: str | None,
    source_path: Path,
    output_dir: Path,
    dpi: int,
    emit_pdf: bool,
    platform_name: str,
    fallback_reason: str,
    word_attempt_error: str | None,
) -> dict:
    """Convert with headless LibreOffice in a throwaway profile, then rasterize."""

    if not converter_path:
        raise RenderError("pdftoppm is required for LibreOffice PNG QA.")

    job_dir = Path(tempfile.mkdtemp(prefix="word-render-libreoffice-"))
    profile_dir = job_dir / "profile"
    pdf_dir = job_dir / "pdf"
    working_pdf = pdf_dir / f"{source_path.stem}.pdf"
    output_pdf = output_dir / f"{source_path.stem}.pdf"
    try:
        pdf_dir.mkdir()
        try:
            result = run_command(
                [
                    soffice_path,
                    f"-env:UserInstallation={profile_dir.as_uri()}",
                    "--headless",
                    "--norestore",
                    "--convert-to",
                    "pdf",
                    "--outdir",
                    str(pdf_dir),
                    str(source_path),
                ],
                timeout=LIBREOFFICE_TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired as error:
            raise RenderError(
                f"LibreOffice render did not finish within {LIBREOFFICE_TIMEOUT_SECONDS:g} seconds."
            ) from error
        if result.returncode != 0:
            raise RenderError(format_command_failure("LibreOffice render", result))
        if not working_pdf.is_file() or working_pdf.stat().st_size == 0:
            details = (result.stderr or result.stdout or "no diagnostic output").strip()
            raise RenderError(
                f"LibreOffice render completed with exit code 0 but did not produce a non-empty PDF: {details}"
            )

        converter = run_command(
            [converter_path, "-png", "-r", str(dpi), str(working_pdf), str(output_dir / "page")]
        )
        if converter.returncode != 0:
            raise RenderError(format_command_failure("pdftoppm", converter))
        pages = require_pages(output_dir)
        if emit_pdf:
            shutil.copy2(working_pdf, output_pdf)
        evidence = {
            "Renderer": "libreoffice",
            "Backend": LIBREOFFICE_BACKEND,
            "Platform": platform_name,
            "Source": str(source_path),
            "SourceSha256": sha256(source_path),
            "Pdf": str(output_pdf) if emit_pdf else None,
            "PageCount": len(pages),
            "Pages": [str(page) for page in pages],
            "FallbackReason": fallback_reason,
            "WordAttemptError": word_attempt_error,
            "LibreOfficePath": soffice_path,
            "LibreOfficeVersion": libreoffice_version(soffice_path),
        }
        write_evidence(output_dir, evidence)
        return evidence
    except OSError as error:
        raise RenderError(f"LibreOffice render failed: {error}") from error
    finally:
        shutil.rmtree(job_dir, ignore_errors=True)


def capability_payload(
    platform_name: str,
    capability: WordCapability,
    plan: RenderPlan,
    soffice_path: str | None,
    converter_path: str | None,
    work_dir: Path | None = None,
) -> dict:
    return {
        "Renderer": plan.renderer,
        "Backend": plan.backend,
        "Platform": platform_name,
        "WordPdfExport": capability.pdf_export_available
        if capability.pdf_export_available is not None
        else capability.available,
        "WordPngRender": capability.available,
        "WordVersion": capability.version,
        "PdfToPpmPath": converter_path,
        "Reason": capability.reason,
        "ReasonCode": capability.reason_code,
        "FallbackReason": plan.fallback_reason,
        "LibreOfficePath": soffice_path,
        "FallbackAvailable": bool(soffice_path and converter_path),
        "WorkDir": str(work_dir) if work_dir else None,
    }


def render(
    source_path: Path,
    output_dir: Path,
    dpi: int,
    emit_pdf: bool,
    platform_name: str,
    script_dir: Path,
    soffice_path: str | None,
    converter_path: str | None,
    capability: WordCapability,
    plan: RenderPlan,
    work_dir: Path | None = None,
    fallback_policy: str = "auto",
) -> dict:
    remove_earlier_output(output_dir)
    if not source_path.is_file():
        raise RenderError(f"Input DOCX does not exist: {source_path}")
    output_dir.mkdir(parents=True, exist_ok=True)

    if fallback_policy not in {"auto", "allow", "deny"}:
        raise RenderError(f"Unsupported fallback policy: {fallback_policy}")

    word_attempt_error = None

    if plan.renderer != "word" and fallback_policy == "deny":
        detail = plan.fallback_reason or "Word rendering was not selected."
        raise policy_error("WORD_RENDER_BLOCKED", f"LibreOffice fallback is denied. {detail}")

    if plan.renderer == "word":
        try:
            if plan.backend == WINDOWS_BACKEND:
                evidence = run_windows_word(
                    script_dir,
                    source_path,
                    output_dir,
                    dpi,
                    emit_pdf,
                    work_dir,
                )
                evidence["Backend"] = WINDOWS_BACKEND
                evidence["Platform"] = platform_name
                evidence["WordAttemptError"] = None
                # The adapter counts every page-*.png, page-cover.png included, and has to stay
                # identical to the original, so the pages are counted again here.
                pages = require_pages(output_dir)
                evidence["PageCount"] = len(pages)
                evidence["Pages"] = [str(page) for page in pages]
                write_evidence(output_dir, evidence)
                return evidence
            return run_macos_word(capability, source_path, output_dir, dpi, emit_pdf, work_dir)
        except RenderError as error:
            word_attempt_error = str(error)
            try:
                # Word can write pages, and on Windows evidence, before it fails.
                remove_earlier_output(output_dir)
            except RenderError as cleanup_error:
                word_attempt_error += f" {cleanup_error}"
                if fallback_policy != "deny":
                    raise RenderError(word_attempt_error) from cleanup_error
            if fallback_policy == "deny":
                raise policy_error(
                    "WORD_RENDER_BLOCKED",
                    f"Word render failed and LibreOffice fallback is denied. {word_attempt_error}",
                ) from error
            plan = RenderPlan(
                renderer="libreoffice",
                backend=LIBREOFFICE_BACKEND,
                fallback_reason="Word was available but the document render failed; LibreOffice fallback was used.",
            )

    if soffice_path is None:
        detail = plan.fallback_reason or "No supported renderer is available."
        if word_attempt_error:
            detail += f" Word attempt: {word_attempt_error}"
        raise RenderError(detail)

    return run_libreoffice_fallback(
        soffice_path,
        converter_path,
        source_path,
        output_dir,
        dpi,
        emit_pdf,
        platform_name,
        plan.fallback_reason or "Word rendering was not selected.",
        word_attempt_error,
    )


def parse_args(argv: Sequence[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Render DOCX to page PNGs with Word first and a LibreOffice fallback."
    )
    parser.add_argument("input_path", nargs="?", help="DOCX file to render.")
    parser.add_argument("--output-dir", help="Directory for page PNGs and render-evidence.json.")
    parser.add_argument("--dpi", type=int, default=180, help="PNG resolution (72-600, default: 180).")
    parser.add_argument("--emit-pdf", action="store_true", help="Keep the intermediate PDF.")
    parser.add_argument("--check-only", action="store_true", help="Report the selected route without rendering a DOCX.")
    parser.add_argument(
        "--work-dir",
        help="Optional persistent directory that Word alone may use for probes and temporary document copies.",
    )
    parser.add_argument(
        "--fallback-policy",
        choices=("auto", "allow", "deny"),
        default="auto",
        help="LibreOffice behavior after Word is unavailable or fails (default: auto).",
    )
    parser.add_argument(
        "--soffice",
        help="Explicit path to the LibreOffice soffice executable (or set SOFFICE_PATH).",
    )
    args = parser.parse_args(argv)
    if not args.check_only and not args.input_path:
        parser.error("input_path is required unless --check-only is used.")
    if not 72 <= args.dpi <= 600:
        parser.error("--dpi must be between 72 and 600.")
    return args


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    script_dir = Path(__file__).resolve().parent
    platform_name = sys.platform
    work_dir = Path(args.work_dir).expanduser().resolve() if args.work_dir else None
    soffice_path = resolve_soffice(args.soffice, platform_name)
    capability = detect_word_capability(platform_name, script_dir, work_dir)
    converter_path = capability.converter_path or find_executable(
        "pdftoppm", os.environ.get("PDFTOPPM_PATH")
    )
    plan = choose_renderer(platform_name, capability, soffice_path)

    if args.check_only:
        print(
            json.dumps(
                capability_payload(
                    platform_name, capability, plan, soffice_path, converter_path, work_dir
                ),
                ensure_ascii=False,
            )
        )
        return 0

    source_path = Path(args.input_path).expanduser().resolve()
    output_dir = Path(args.output_dir).expanduser().resolve() if args.output_dir else source_path.with_suffix("")
    try:
        evidence = render(
            source_path,
            output_dir,
            args.dpi,
            args.emit_pdf,
            platform_name,
            script_dir,
            soffice_path,
            converter_path,
            capability,
            plan,
            work_dir,
            args.fallback_policy,
        )
    except RenderError as error:
        print(f"render_docx.py: {error}", file=sys.stderr)
        return 1
    print(json.dumps(evidence, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
