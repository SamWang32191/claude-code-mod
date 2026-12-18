import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from zipfile import ZIP_DEFLATED, ZipFile


SCRIPT_PATH = Path(__file__).parents[1] / "scripts" / "render_docx.py"
WORD_ADAPTER_PATH = Path(__file__).parents[1] / "scripts" / "render_with_word.ps1"


def write_one_page_docx(output_path: Path) -> None:
    content_types = '''<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>'''
    relationships = '''<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>'''
    document_xml = '''<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>One-page Word renderer regression probe.</w:t></w:r></w:p>
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr>
  </w:body>
</w:document>'''
    with ZipFile(output_path, "w", ZIP_DEFLATED) as document:
        document.writestr("[Content_Types].xml", content_types)
        document.writestr("_rels/.rels", relationships)
        document.writestr("word/document.xml", document_xml)


def write_two_page_docx(output_path: Path) -> None:
    """A document whose second page exists only if every page is rendered."""

    write_one_page_docx(output_path)
    with ZipFile(output_path) as document:
        parts = {name: document.read(name) for name in document.namelist()}
    body = parts["word/document.xml"].decode("utf-8").replace(
        "</w:p>",
        '</w:p><w:p><w:r><w:br w:type="page"/><w:t>Second page.</w:t></w:r></w:p>',
        1,
    )
    parts["word/document.xml"] = body.encode("utf-8")
    with ZipFile(output_path, "w", ZIP_DEFLATED) as document:
        for name, data in parts.items():
            document.writestr(name, data)


def load_renderer_module():
    spec = importlib.util.spec_from_file_location("word_render_docx", SCRIPT_PATH)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


class RendererSelectionTests(unittest.TestCase):
    def setUp(self):
        self.renderer = load_renderer_module()
        self.soffice = "/opt/libreoffice/program/soffice"

    def test_windows_routes_a_working_word_probe_to_word_com(self):
        """A regression where Windows ignores a successful Word probe must fail here."""
        plan = self.renderer.choose_renderer(
            platform_name="win32",
            word_capability=self.renderer.WordCapability(
                available=True,
                backend="word-com",
                version="16.0",
                converter_path="C:/tools/pdftoppm.exe",
            ),
            soffice_path=self.soffice,
        )

        self.assertEqual("word", plan.renderer)
        self.assertEqual("word-com", plan.backend)

    def test_windows_probe_forwards_an_explicit_persistent_work_directory(self):
        """A strict caller must be able to keep every Word probe under one approved root."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            work_dir = root / "word-render"
            script_dir = root / "scripts"
            script_dir.mkdir()
            (script_dir / "render_with_word.ps1").write_text("# adapter", encoding="utf-8")
            result = subprocess.CompletedProcess(
                [],
                0,
                json.dumps(
                    {
                        "WordPdfExport": True,
                        "WordPngRender": True,
                        "WordVersion": "16.0",
                        "PdfToPpmPath": "C:/tools/pdftoppm.exe",
                    }
                ),
                "",
            )
            with (
                patch.object(self.renderer, "find_executable", return_value="pwsh"),
                patch.object(self.renderer, "run_command", return_value=result) as run_command,
            ):
                capability = self.renderer.probe_windows_word(
                    script_dir,
                    work_dir=work_dir,
                )

        self.assertTrue(capability.available)
        command = run_command.call_args.args[0]
        self.assertEqual(str(work_dir), command[command.index("-WorkDir") + 1])

    def test_deny_fallback_never_invokes_libreoffice_after_word_failure(self):
        """UI manuals must be able to stop safely when Word loses file permissions."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            output = root / "output"
            capability = self.renderer.WordCapability(
                available=True,
                backend="word-com",
                version="16.0",
                converter_path="C:/tools/pdftoppm.exe",
            )
            plan = self.renderer.RenderPlan("word", "word-com", None)
            with (
                patch.object(
                    self.renderer,
                    "run_windows_word",
                    side_effect=self.renderer.RenderError("access denied"),
                ),
                patch.object(self.renderer, "run_libreoffice_fallback") as fallback,
            ):
                with self.assertRaisesRegex(self.renderer.RenderError, "WORD_RENDER_BLOCKED"):
                    self.renderer.render(
                        source,
                        output,
                        dpi=180,
                        emit_pdf=False,
                        platform_name="win32",
                        script_dir=Path("C:/word-render/scripts"),
                        soffice_path=self.soffice,
                        converter_path="C:/tools/pdftoppm.exe",
                        capability=capability,
                        plan=plan,
                        work_dir=root / "persistent-word-root",
                        fallback_policy="deny",
                    )

        fallback.assert_not_called()

    def test_macos_word_export_keeps_paths_out_of_applescript_source(self):
        """A path containing quotes must be passed as an argument, never script text."""
        source_path = Path('/tmp/quoted "source".docx')
        pdf_path = Path('/tmp/quoted "render".pdf')
        command = self.renderer.macos_word_export_command(source_path, pdf_path)

        self.assertEqual("osascript", command[0])
        self.assertEqual(str(source_path), command[-2])
        self.assertEqual(str(pdf_path), command[-1])
        self.assertNotIn(str(source_path), command[2])
        self.assertIn("set pdfFile to item 2 of argv", command[2])
        self.assertNotIn("set pdfFile to POSIX file", command[2])
        self.assertIn("open sourceFile", command[2])
        self.assertIn("set sourceDocument to active document", command[2])
        self.assertNotIn("set sourceDocument to open sourceFile", command[2])
        self.assertIn("file format format PDF", command[2])

    def test_macos_probe_uses_a_persistent_work_directory(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            configured = Path(temporary_directory) / "word-render"
            with patch.dict(os.environ, {"WORD_RENDER_TEMP_DIR": str(configured)}):
                first = self.renderer.macos_word_work_dir()
                second = self.renderer.macos_word_work_dir()

        self.assertEqual(configured.resolve(), first)
        self.assertEqual(first, second)
        probe_pdf = first / f".word-render-probe-{os.getpid()}.pdf"
        self.assertEqual(probe_pdf, Path(self.renderer.macos_word_probe_command(probe_pdf)[-1]))

    def test_macos_probe_pdf_path_is_plain_text_for_word(self):
        command = self.renderer.macos_word_probe_command(Path('/tmp/quoted "probe".pdf'))

        self.assertIn("set pdfFile to item 1 of argv", command[2])
        self.assertNotIn("set pdfFile to POSIX file", command[2])

    def test_wait_for_nonempty_file_handles_delayed_visibility(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_path = Path(temporary_directory) / "delayed.pdf"

            def publish_pdf(_seconds):
                pdf_path.write_bytes(b"PDF")

            with (
                patch.object(self.renderer.time, "monotonic", side_effect=[0.0, 0.0]),
                patch.object(self.renderer.time, "sleep", side_effect=publish_pdf),
            ):
                available = self.renderer.wait_for_nonempty_file(
                    pdf_path,
                    timeout_seconds=1.0,
                    poll_seconds=0.1,
                )

        self.assertTrue(available)

    def test_wait_for_nonempty_file_stops_at_the_deadline(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            pdf_path = Path(temporary_directory) / "missing.pdf"
            with patch.object(
                self.renderer.time,
                "monotonic",
                side_effect=[0.0, 1.0],
            ):
                available = self.renderer.wait_for_nonempty_file(
                    pdf_path,
                    timeout_seconds=1.0,
                    poll_seconds=0.1,
                )

        self.assertFalse(available)

    def test_macos_capability_probe_reuses_and_cleans_the_persistent_directory(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            work_dir = Path(temporary_directory) / "word-render"
            commands = []

            def fake_run(command):
                commands.append(command)
                return subprocess.CompletedProcess(command, 0, "16.111.2", "")

            def publish_delayed_pdf(path):
                path.write_bytes(b"PDF")
                return True

            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(
                    self.renderer,
                    "find_executable",
                    side_effect=lambda name, explicit_path=None: f"/usr/bin/{name}",
                ),
                patch.object(self.renderer, "run_command", side_effect=fake_run),
                patch.object(
                    self.renderer,
                    "wait_for_nonempty_file",
                    side_effect=publish_delayed_pdf,
                ),
            ):
                capability = self.renderer.probe_macos_word()

            probe_pdf = Path(commands[0][-1])
            self.assertTrue(capability.available)
            self.assertEqual(work_dir, probe_pdf.parent)
            self.assertFalse(probe_pdf.exists())

    def test_macos_capability_probe_reports_missing_pdf_after_successful_command(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            work_dir = Path(temporary_directory) / "word-render"
            result = subprocess.CompletedProcess([], 0, "16.111.2", "")
            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(
                    self.renderer,
                    "find_executable",
                    side_effect=lambda name, explicit_path=None: f"/usr/bin/{name}",
                ),
                patch.object(self.renderer, "run_command", return_value=result),
                patch.object(self.renderer, "wait_for_nonempty_file", return_value=False),
            ):
                capability = self.renderer.probe_macos_word()

        self.assertFalse(capability.available)
        self.assertEqual("16.111.2", capability.version)
        self.assertIn("completed with exit code 0", capability.reason)
        self.assertNotIn("failed with exit code 0", capability.reason)

    def test_macos_render_keeps_all_word_file_access_in_the_persistent_work_directory(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            # Not .docx, so a copy that always gets a .docx name is caught.
            source = root / "source.docm"
            source.write_bytes(b"DOCX")
            output = root / "output"
            output.mkdir()
            work_dir = root / "word-render"
            work_dir.mkdir()
            (work_dir / "policy.md").write_text("keep", encoding="utf-8")
            commands = []

            def fake_run(command):
                commands.append(command)
                if command[0] == "osascript":
                    self.assertEqual(b"DOCX", Path(command[-2]).read_bytes())
                    Path(command[-1]).write_bytes(b"PDF")
                else:
                    Path(f"{command[-1]}-1.png").write_bytes(b"PNG")
                return subprocess.CompletedProcess(command, 0, "16.111.2", "")

            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path="/usr/bin/pdftoppm",
            )
            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(self.renderer, "run_command", side_effect=fake_run),
            ):
                evidence = self.renderer.run_macos_word(
                    capability,
                    source,
                    output,
                    dpi=96,
                    emit_pdf=True,
                )

            working_source = Path(commands[0][-2])
            working_pdf = Path(commands[0][-1])
            # Word for Mac asks for access again for every folder it has not seen, but not for
            # new files in the approved work directory, so Word may only open files directly in it.
            self.assertEqual(work_dir, working_source.parent)
            self.assertEqual(work_dir, working_pdf.parent)
            self.assertTrue(working_source.name.startswith("codex-word-job-"))
            self.assertEqual(".docm", working_source.suffix)
            self.assertEqual(f"{working_source.stem}.pdf", working_pdf.name)
            self.assertEqual(output / "source.pdf", Path(evidence["Pdf"]))
            self.assertTrue((output / "source.pdf").is_file())
            self.assertEqual(["policy.md"], sorted(path.name for path in work_dir.iterdir()))

    def test_macos_render_removes_its_work_files_when_word_export_fails(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            output = root / "output"
            output.mkdir()
            work_dir = root / "word-render"
            work_dir.mkdir()
            (work_dir / "policy.md").write_text("keep", encoding="utf-8")
            # The copy another render, still running, has just handed to Word.
            other_render = work_dir / "codex-word-job-fedcba9876543210fedcba9876543210.docx"
            other_render.write_bytes(b"DOCX")
            files_while_word_ran = []

            def fake_run(command):
                # Word writes the PDF and then reports failure, so both work files exist.
                Path(command[-1]).write_bytes(b"PDF")
                files_while_word_ran.extend(path.name for path in work_dir.iterdir())
                return subprocess.CompletedProcess(command, 1, "", "Word crashed")

            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path="/usr/bin/pdftoppm",
            )
            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(self.renderer, "run_command", side_effect=fake_run),
                self.assertRaisesRegex(self.renderer.RenderError, "Word crashed"),
            ):
                self.renderer.run_macos_word(
                    capability,
                    source,
                    output,
                    dpi=96,
                    emit_pdf=False,
                )

            work_files = [
                name
                for name in files_while_word_ran
                if name.startswith("codex-word-job-") and name != other_render.name
            ]
            self.assertEqual(2, len(work_files))
            self.assertEqual(
                sorted([other_render.name, "policy.md"]),
                sorted(path.name for path in work_dir.iterdir()),
            )

    def test_macos_render_removes_day_old_job_files_but_not_a_slow_renders_files(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            output = root / "output"
            output.mkdir()
            work_dir = root / "word-render"
            work_dir.mkdir()
            (work_dir / "policy.md").write_text("keep", encoding="utf-8")
            two_days_ago = time.time() - 2 * 24 * 60 * 60
            # A PDF Word finished two days ago, after its render had stopped waiting for it.
            leftover = work_dir / "codex-word-job-0123456789abcdef0123456789abcdef.pdf"
            leftover.write_bytes(b"PDF")
            os.utime(leftover, (two_days_ago, two_days_ago))
            # Just as old, but not a job file.
            notes = work_dir / "notes.txt"
            notes.write_text("keep", encoding="utf-8")
            os.utime(notes, (two_days_ago, two_days_ago))
            # A render can run for minutes: each Word step of the AppleScript can wait up to two
            # minutes, then come the PDF wait and pdftoppm.  An hour-old copy may be a slow render's.
            slow_render = work_dir / "codex-word-job-00112233445566778899aabbccddeeff.docx"
            slow_render.write_bytes(b"DOCX")
            an_hour_ago = time.time() - 60 * 60
            os.utime(slow_render, (an_hour_ago, an_hour_ago))

            def fake_run(command):
                if command[0] == "osascript":
                    Path(command[-1]).write_bytes(b"PDF")
                else:
                    Path(f"{command[-1]}-1.png").write_bytes(b"PNG")
                return subprocess.CompletedProcess(command, 0, "", "")

            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path="/usr/bin/pdftoppm",
            )
            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(self.renderer, "run_command", side_effect=fake_run),
            ):
                self.renderer.run_macos_word(
                    capability,
                    source,
                    output,
                    dpi=96,
                    emit_pdf=False,
                )

            self.assertEqual(
                sorted(["notes.txt", "policy.md", slow_render.name]),
                sorted(path.name for path in work_dir.iterdir()),
            )

    def test_macos_render_started_while_another_is_in_word_keeps_that_renders_files(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            # A manual last edited two days ago: a copy that kept its time would look day-old.
            two_days_ago = time.time() - 2 * 24 * 60 * 60
            os.utime(source, (two_days_ago, two_days_ago))
            work_dir = root / "word-render"
            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path="/usr/bin/pdftoppm",
            )
            second_render_started = []
            first_copy_kept = []

            def render(output_name):
                output = root / output_name
                output.mkdir()
                self.renderer.run_macos_word(capability, source, output, dpi=96, emit_pdf=False)

            def fake_run(command):
                if command[0] == "osascript":
                    if not second_render_started:
                        # While Word works on the first copy, a second render starts.
                        second_render_started.append(True)
                        first_copy = Path(command[-2])
                        render("output-second")
                        first_copy_kept.append(first_copy.exists())
                    Path(command[-1]).write_bytes(b"PDF")
                else:
                    Path(f"{command[-1]}-1.png").write_bytes(b"PNG")
                return subprocess.CompletedProcess(command, 0, "", "")

            with (
                patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                patch.object(self.renderer, "run_command", side_effect=fake_run),
            ):
                render("output-first")

            self.assertEqual([True], first_copy_kept)

    def test_macos_render_uses_distinct_work_files_for_different_processes(self):
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            work_dir = root / "word-render"
            commands = []

            def fake_run(command):
                commands.append(command)
                if command[0] == "osascript":
                    Path(command[-1]).write_bytes(b"PDF")
                else:
                    Path(f"{command[-1]}-1.png").write_bytes(b"PNG")
                return subprocess.CompletedProcess(command, 0, "", "")

            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path="/usr/bin/pdftoppm",
            )
            for process_id in (1001, 2002):
                output = root / f"output-{process_id}"
                output.mkdir()
                with (
                    patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                    patch.object(self.renderer.os, "getpid", return_value=process_id),
                    patch.object(self.renderer, "run_command", side_effect=fake_run),
                ):
                    self.renderer.run_macos_word(
                        capability,
                        source,
                        output,
                        dpi=96,
                        emit_pdf=False,
                    )

            word_commands = [command for command in commands if command[0] == "osascript"]
            self.assertEqual(2, len(word_commands))
            self.assertNotEqual(word_commands[0][-2], word_commands[1][-2])
            self.assertNotEqual(word_commands[0][-1], word_commands[1][-1])
            self.assertEqual(work_dir, Path(word_commands[0][-2]).parent)
            self.assertEqual(work_dir, Path(word_commands[1][-2]).parent)

    def test_linux_always_uses_libreoffice(self):
        """A future Linux Word/Wine detection must not bypass the supported fallback."""
        plan = self.renderer.choose_renderer(
            platform_name="linux",
            word_capability=self.renderer.WordCapability(
                available=True,
                backend="word-com",
                version="16.0",
                converter_path="/usr/bin/pdftoppm",
            ),
            soffice_path=self.soffice,
        )

        self.assertEqual("libreoffice", plan.renderer)
        self.assertEqual("libreoffice-headless", plan.backend)

    def test_command_runner_decodes_utf8_chinese_output_on_windows(self):
        """A locale-default decoder must not corrupt Word evidence with Chinese paths."""
        result = self.renderer.run_command(
            [
                sys.executable,
                "-c",
                "import sys; sys.stdout.buffer.write('測試'.encode('utf-8'))",
            ]
        )

        self.assertEqual(0, result.returncode)
        self.assertEqual("測試", result.stdout)

    @unittest.skipUnless(
        sys.platform.startswith("win") and shutil.which("pwsh") and shutil.which("pdftoppm"),
        "requires an interactive Windows Word and pdftoppm environment",
    )
    def test_windows_adapter_writes_evidence_for_a_single_rendered_page(self):
        """A scalar one-page result must not prevent evidence from being written."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "one-page.docx"
            output = root / "output"
            work_dir = root / "persistent-word-root"
            write_one_page_docx(source)

            result = subprocess.run(
                [
                    shutil.which("pwsh"),
                    "-NoProfile",
                    "-File",
                    str(WORD_ADAPTER_PATH),
                    "-InputPath",
                    str(source),
                    "-OutputDir",
                    str(output),
                    "-WorkDir",
                    str(work_dir),
                    "-EmitPdf",
                ],
                check=False,
                capture_output=True,
                text=True,
                encoding="utf-8",
            )

            self.assertEqual(0, result.returncode, result.stderr)
            evidence = json.loads((output / "render-evidence.json").read_text(encoding="utf-8-sig"))
            self.assertEqual("word", evidence["Renderer"])
            self.assertEqual(1, evidence["PageCount"])
            self.assertEqual(1, len(evidence["Pages"]))
            self.assertEqual(work_dir.resolve(), Path(evidence["WorkDir"]).resolve())
            self.assertEqual([], list(work_dir.glob("codex-word-job-*")))

    @unittest.skipUnless(
        sys.platform.startswith("win") and shutil.which("pwsh") and shutil.which("pdftoppm"),
        "requires an interactive Windows Word and pdftoppm environment",
    )
    def test_windows_entrypoint_uses_the_work_root_and_strict_fallback_policy(self):
        """The public CLI must pass the UI-safe options all the way to Word."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "entrypoint.docx"
            output = root / "output"
            work_dir = root / "persistent-word-root"
            write_one_page_docx(source)

            result = subprocess.run(
                [
                    sys.executable,
                    str(SCRIPT_PATH),
                    str(source),
                    "--output-dir",
                    str(output),
                    "--work-dir",
                    str(work_dir),
                    "--fallback-policy",
                    "deny",
                    "--emit-pdf",
                ],
                check=False,
                capture_output=True,
                text=True,
                encoding="utf-8",
            )

            self.assertEqual(0, result.returncode, result.stderr)
            evidence = json.loads((output / "render-evidence.json").read_text(encoding="utf-8-sig"))
            self.assertEqual("word", evidence["Renderer"])
            self.assertEqual(work_dir.resolve(), Path(evidence["WorkDir"]).resolve())
            self.assertEqual([], list(work_dir.glob("codex-word-job-*")))


REAL_SOFFICE = load_renderer_module().resolve_soffice(None)
REAL_PDFTOPPM = shutil.which("pdftoppm")
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class MacosJobFilePropertyTests(unittest.TestCase):
    """The #9/#10 bugs as one property over any work directory, instead of one arrangement each.

    Whatever is in the work directory when a render starts, and however old the source is:
    the render removes job files past the stale line plus its own two files, and nothing else.
    """

    def setUp(self):
        self.renderer = load_renderer_module()

    def test_any_work_directory_loses_only_day_old_job_files_and_the_renders_own(self):
        import random

        random_source = random.Random(20261218)
        prefix = self.renderer.MACOS_JOB_FILE_PREFIX
        # Where the line sits is the script's choice, as long as a slow render's hour-old files
        # stay on the safe side of it.
        stale = self.renderer.MACOS_STALE_JOB_FILE_SECONDS
        an_hour = 60 * 60
        self.assertGreater(stale, 2 * an_hour)
        # Ages on both sides of the line.  None sits within a minute of it: the render reads the
        # clock itself, a moment after the test does.
        ages = [0, 30, an_hour, stale - 60, stale + 60, 2 * stale, 400 * stale]
        other_names = ["policy.md", "notes.txt", "word-job-1.pdf", "x-codex-word-job-1.pdf", "Codex-Word-Job-1.pdf"]
        capability = self.renderer.WordCapability(
            available=True,
            backend="word-mac-applescript",
            version="16.111.2",
            converter_path="/usr/bin/pdftoppm",
        )

        for case in range(40):
            with self.subTest(case=case), tempfile.TemporaryDirectory() as temporary_directory:
                root = Path(temporary_directory)
                source = root / "source.docx"
                source.write_bytes(b"DOCX")
                # A source of any age: its copy must never look like a leftover (the copy2 bug).
                source_age = random_source.choice(ages)
                os.utime(source, (time.time() - source_age,) * 2)
                output = root / "output"
                output.mkdir()
                work_dir = root / "word-render"
                work_dir.mkdir()

                expected = set()
                for index in range(random_source.randint(0, 8)):
                    is_job_file = random_source.random() < 0.6
                    name = (
                        f"{prefix}{random_source.getrandbits(128):032x}{random_source.choice(['.pdf', '.docx', ''])}"
                        if is_job_file
                        else f"{index}-{random_source.choice(other_names)}"
                    )
                    age = random_source.choice(ages)
                    path = work_dir / name
                    path.write_bytes(b"x")
                    os.utime(path, (time.time() - age,) * 2)
                    if not (is_job_file and age > stale):
                        expected.add(name)

                seen_by_word = []
                fails = random_source.random() < 0.3

                def fake_run(command):
                    if command[0] == "osascript":
                        # While Word works, a second render starts in the same directory and
                        # cleans up: this render's files must survive it.
                        self.renderer.remove_stale_macos_job_files(work_dir)
                        seen_by_word.append({path.name for path in work_dir.iterdir()})
                        if fails:
                            return subprocess.CompletedProcess(command, 1, "", "Word refused")
                        Path(command[-1]).write_bytes(b"PDF")
                    else:
                        Path(f"{command[-1]}-1.png").write_bytes(b"PNG")
                    return subprocess.CompletedProcess(command, 0, "", "")

                with (
                    patch.object(self.renderer, "macos_word_work_dir", return_value=work_dir),
                    patch.object(self.renderer, "run_command", side_effect=fake_run),
                ):
                    try:
                        self.renderer.run_macos_word(capability, source, output, dpi=96, emit_pdf=False)
                    except self.renderer.RenderError:
                        self.assertTrue(fails)
                    else:
                        self.assertFalse(fails)

                where = f"source {source_age}s old, export {'fails' if fails else 'works'}"
                # Word found this render's copy next to everything that should still be there.
                self.assertEqual(1, len(seen_by_word), where)
                own = seen_by_word[0] - expected
                self.assertEqual(1, len(own), where)
                self.assertTrue(next(iter(own)).startswith(prefix), where)
                self.assertTrue(expected <= seen_by_word[0], where)
                # Afterwards exactly the files that were neither stale job files nor its own remain.
                self.assertEqual(expected, {path.name for path in work_dir.iterdir()}, where)


class LibreOfficeFallbackTests(unittest.TestCase):
    """The Claude Code copy renders with a local LibreOffice when Word cannot."""

    def setUp(self):
        self.renderer = load_renderer_module()
        self.soffice = "/opt/libreoffice/program/soffice"
        self.no_word = self.renderer.WordCapability(
            available=False,
            backend="unsupported",
            version=None,
            converter_path=None,
            reason="Word automation is not a supported renderer on this platform.",
        )

    def fake_libreoffice(self, commands, write_pdf=True):
        """Stand in for soffice and pdftoppm, which are the slow external tools."""

        def run(command, timeout=None):
            commands.append(list(command))
            if "--convert-to" in command:
                if write_pdf:
                    pdf_dir = Path(command[command.index("--outdir") + 1])
                    (pdf_dir / f"{Path(command[-1]).stem}.pdf").write_bytes(b"%PDF-1.7")
            elif "--version" not in command:
                Path(f"{command[-1]}-1.png").write_bytes(PNG_SIGNATURE)
            return subprocess.CompletedProcess(command, 0, "LibreOffice 25.2", "")

        return run

    @unittest.skipUnless(REAL_SOFFICE and REAL_PDFTOPPM, "requires LibreOffice and pdftoppm")
    def test_cli_renders_every_page_with_libreoffice_when_word_is_not_available(self):
        """A machine without a usable Word must still get page PNGs and evidence."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            # The CLI reports resolved paths; macOS temp directories sit behind a symlink.
            root = Path(temporary_directory).resolve()
            source = root / "two-pages.docx"
            output = root / "output"
            write_two_page_docx(source)
            stdout = io.StringIO()
            with (
                patch.object(self.renderer, "detect_word_capability", return_value=self.no_word),
                redirect_stdout(stdout),
            ):
                exit_code = self.renderer.main(
                    [str(source), "--output-dir", str(output), "--emit-pdf", "--dpi", "72"]
                )

            self.assertEqual(0, exit_code)
            printed = json.loads(stdout.getvalue())
            evidence = json.loads((output / "render-evidence.json").read_text(encoding="utf-8"))
            self.assertEqual(printed, evidence)
            self.assertEqual("libreoffice", evidence["Renderer"])
            self.assertEqual("libreoffice-headless", evidence["Backend"])
            self.assertEqual(2, evidence["PageCount"])
            self.assertEqual(
                [str(output / "page-1.png"), str(output / "page-2.png")], evidence["Pages"]
            )
            for page in evidence["Pages"]:
                self.assertEqual(PNG_SIGNATURE, Path(page).read_bytes()[:8])
            self.assertEqual(self.renderer.sha256(source), evidence["SourceSha256"])
            self.assertEqual(str(output / "two-pages.pdf"), evidence["Pdf"])
            self.assertEqual(b"%PDF", (output / "two-pages.pdf").read_bytes()[:4])
            self.assertIn("not a supported renderer", evidence["FallbackReason"])
            self.assertIsNone(evidence["WordAttemptError"])

    @unittest.skipUnless(REAL_SOFFICE and REAL_PDFTOPPM, "requires LibreOffice and pdftoppm")
    def test_word_failure_falls_back_to_libreoffice_and_records_the_word_error(self):
        """QA notes must be able to say that Word was tried and why it was not used."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "one-page.docx"
            output = root / "output"
            write_one_page_docx(source)
            capability = self.renderer.WordCapability(
                available=True,
                backend="word-mac-applescript",
                version="16.111.2",
                converter_path=REAL_PDFTOPPM,
            )
            with patch.object(
                self.renderer,
                "run_macos_word",
                side_effect=self.renderer.RenderError("Word for Mac render failed: access denied"),
            ):
                evidence = self.renderer.render(
                    source,
                    output,
                    dpi=72,
                    emit_pdf=False,
                    platform_name="darwin",
                    script_dir=Path(self.renderer.__file__).parent,
                    soffice_path=REAL_SOFFICE,
                    converter_path=REAL_PDFTOPPM,
                    capability=capability,
                    plan=self.renderer.RenderPlan("word", "word-mac-applescript"),
                    fallback_policy="allow",
                )

            self.assertEqual("libreoffice", evidence["Renderer"])
            self.assertEqual(1, evidence["PageCount"])
            self.assertIn("access denied", evidence["WordAttemptError"])
            self.assertIsNone(evidence["Pdf"])
            self.assertFalse((output / "one-page.pdf").exists())
            self.assertEqual(PNG_SIGNATURE, (output / "page-1.png").read_bytes()[:8])

    def test_deny_policy_stops_before_libreoffice_when_word_is_not_selected(self):
        """A strict caller must never get a LibreOffice render it did not allow."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            plan = self.renderer.choose_renderer("linux", self.no_word, self.soffice)
            with patch.object(self.renderer, "run_libreoffice_fallback") as fallback:
                with self.assertRaisesRegex(self.renderer.RenderError, "WORD_RENDER_BLOCKED"):
                    self.renderer.render(
                        source,
                        root / "output",
                        dpi=180,
                        emit_pdf=False,
                        platform_name="linux",
                        script_dir=root,
                        soffice_path=self.soffice,
                        converter_path="/usr/bin/pdftoppm",
                        capability=self.no_word,
                        plan=plan,
                        fallback_policy="deny",
                    )

            fallback.assert_not_called()

    def test_libreoffice_exit_zero_without_a_pdf_is_an_error(self):
        """LibreOffice can exit 0 after a failed conversion; that is not a render."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            output = root / "output"
            output.mkdir()
            commands = []
            with patch.object(
                self.renderer, "run_command", side_effect=self.fake_libreoffice(commands, write_pdf=False)
            ):
                with self.assertRaisesRegex(self.renderer.RenderError, "did not produce a non-empty PDF"):
                    self.renderer.run_libreoffice_fallback(
                        self.soffice,
                        "/usr/bin/pdftoppm",
                        source,
                        output,
                        dpi=96,
                        emit_pdf=False,
                        platform_name="linux",
                        fallback_reason="Word rendering was not selected.",
                        word_attempt_error=None,
                    )

            self.assertFalse((output / "render-evidence.json").exists())
            self.assertEqual([], list(output.glob("page-*.png")))

    def test_libreoffice_uses_a_throwaway_profile_and_leaves_nothing_behind(self):
        """A render must not read or lock the user's own LibreOffice profile."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            source = root / "source.docx"
            source.write_bytes(b"DOCX")
            output = root / "output"
            output.mkdir()
            commands = []
            with patch.object(
                self.renderer, "run_command", side_effect=self.fake_libreoffice(commands)
            ):
                evidence = self.renderer.run_libreoffice_fallback(
                    self.soffice,
                    "/usr/bin/pdftoppm",
                    source,
                    output,
                    dpi=96,
                    emit_pdf=True,
                    platform_name="linux",
                    fallback_reason="Word rendering was not selected.",
                    word_attempt_error=None,
                )

            convert = next(command for command in commands if "--convert-to" in command)
            profile_argument = next(
                argument for argument in convert if argument.startswith("-env:UserInstallation=")
            )
            job_dir = Path(convert[convert.index("--outdir") + 1]).parent
            self.assertEqual(
                (job_dir / "profile").as_uri(), profile_argument.partition("=")[2]
            )
            self.assertFalse(job_dir.exists())
            self.assertNotIn(Path.home(), job_dir.parents)
            self.assertEqual(1, evidence["PageCount"])
            self.assertEqual(b"%PDF-1.7", (output / "source.pdf").read_bytes())

    def test_configured_soffice_is_never_replaced_by_another_install(self):
        """A caller that pins one LibreOffice must not silently get a different one."""
        with tempfile.TemporaryDirectory() as temporary_directory:
            pinned = Path(temporary_directory) / "soffice"
            pinned.write_text("#!/bin/sh\n", encoding="utf-8")
            with patch.object(self.renderer.shutil, "which", return_value="/usr/bin/soffice"):
                found = self.renderer.resolve_soffice(str(pinned), "linux")
                missing = self.renderer.resolve_soffice(str(pinned) + "-missing", "linux")
                discovered = self.renderer.resolve_soffice(None, "linux")

        self.assertEqual(str(pinned.resolve()), found)
        self.assertIsNone(missing)
        self.assertEqual("/usr/bin/soffice", discovered)

    def test_check_only_reports_whether_the_fallback_can_actually_render(self):
        """LibreOffice without pdftoppm cannot produce pages, so it is not a fallback."""
        plan = self.renderer.choose_renderer("linux", self.no_word, self.soffice)
        without_converter = self.renderer.capability_payload(
            "linux", self.no_word, plan, self.soffice, None
        )
        with_converter = self.renderer.capability_payload(
            "linux", self.no_word, plan, self.soffice, "/usr/bin/pdftoppm"
        )
        without_libreoffice = self.renderer.capability_payload(
            "linux", self.no_word, plan, None, "/usr/bin/pdftoppm"
        )

        self.assertFalse(without_converter["FallbackAvailable"])
        self.assertTrue(with_converter["FallbackAvailable"])
        self.assertFalse(without_libreoffice["FallbackAvailable"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
