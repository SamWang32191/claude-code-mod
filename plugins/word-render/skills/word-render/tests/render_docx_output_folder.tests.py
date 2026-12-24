"""What an output folder already holds never becomes part of the render that writes to it."""

import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from support import SCRIPT_PATH, load_renderer_module


WINDOWS_WORD = "word-com"
MACOS_WORD = "word-mac-applescript"
LIBREOFFICE = "libreoffice-headless"
PLATFORMS = {WINDOWS_WORD: "win32", MACOS_WORD: "darwin", LIBREOFFICE: "linux"}


class OutputFolderTests(unittest.TestCase):
    """Every route goes through ``render``; only the external programs are stand-ins.

    A stand-in DOCX or PDF holds its page count as text, so each program can do its own part:
    Word and LibreOffice turn a DOCX into a PDF, and pdftoppm turns a PDF into page images.
    """

    def setUp(self):
        self.renderer = load_renderer_module()
        temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(temporary_directory.cleanup)
        # The script reports resolved paths; macOS temp directories sit behind a symlink.
        self.root = Path(temporary_directory.name).resolve()
        # Set to a page count to make Word leave that many pages behind and then fail.
        self.word_fails_after_pages = None

    def write_pages(self, output, count):
        # pdftoppm pads every page number to the width of the last one.
        width = len(str(count))
        for number in range(1, count + 1):
            (output / f"page-{number:0{width}d}.png").write_bytes(b"PNG")

    def run_program(self, command, timeout=None):
        succeeded = subprocess.CompletedProcess(command, 0, "", "")
        if command[0] == "pwsh":
            return self.run_windows_adapter(command)
        if command[0] == "osascript":
            pages = self.word_fails_after_pages or Path(command[-2]).read_text()
            Path(command[-1]).write_text(str(pages))
        elif "--convert-to" in command:
            source = Path(command[-1])
            pdf_dir = Path(command[command.index("--outdir") + 1])
            (pdf_dir / f"{source.stem}.pdf").write_text(source.read_text())
        elif "--version" not in command:
            pdf = Path(command[-2])
            self.write_pages(Path(command[-1]).parent, int(pdf.read_text()))
            if self.word_fails_after_pages and pdf.parent == self.root / "word-render":
                return subprocess.CompletedProcess(command, 1, "", "Word broke off")
        return succeeded

    def run_windows_adapter(self, command):
        """Do what render_with_word.ps1 does with the folder, down to how it finds its pages."""

        source = Path(command[command.index("-InputPath") + 1])
        output = Path(command[command.index("-OutputDir") + 1])
        self.write_pages(output, self.word_fails_after_pages or int(source.read_text()))
        pages = [str(path) for path in sorted(output.glob("page-*.png"))]
        evidence = {"Renderer": "word", "Source": str(source), "PageCount": len(pages), "Pages": pages}
        (output / "render-evidence.json").write_text(json.dumps(evidence), encoding="utf-8-sig")
        if self.word_fails_after_pages:
            # The adapter can still fail here, when it cannot remove its own work files.
            return subprocess.CompletedProcess(command, 1, "", "Word broke off")
        return subprocess.CompletedProcess(command, 0, "", "")

    def render(self, backend, pages, output, soffice_path="soffice", fallback_policy="auto", run=None):
        """Render a DOCX of that many pages, or one that is not there when ``pages`` is None."""

        source = self.root / "source.docx"
        source.unlink(missing_ok=True)
        if pages is not None:
            source.write_text(str(pages))
        capability = self.renderer.WordCapability(
            available=backend != LIBREOFFICE,
            backend=backend,
            version="16.0",
            converter_path="pdftoppm",
        )
        plan = self.renderer.choose_renderer(PLATFORMS[backend], capability, soffice_path)
        with (
            patch.object(self.renderer, "find_executable", side_effect=lambda name, *_: name),
            patch.object(self.renderer, "run_command", side_effect=run or self.run_program),
        ):
            return self.renderer.render(
                source,
                output,
                dpi=72,
                emit_pdf=False,
                platform_name=PLATFORMS[backend],
                script_dir=SCRIPT_PATH.parent,
                soffice_path=soffice_path,
                converter_path="pdftoppm",
                capability=capability,
                plan=plan,
                work_dir=self.root / "word-render",
                fallback_policy=fallback_policy,
            )

    def assert_render_is(self, evidence, output, backend, page_names):
        """The returned evidence, the evidence file and the folder all show exactly these pages."""

        self.assertEqual(backend, evidence["Backend"])
        self.assertEqual([str(output / name) for name in page_names], evidence["Pages"])
        self.assertEqual(len(page_names), evidence["PageCount"])
        written = (output / "render-evidence.json").read_text(encoding="utf-8")
        self.assertEqual(evidence, json.loads(written))

    def test_a_render_into_a_used_folder_has_only_its_own_pages(self):
        for backend in PLATFORMS:
            for earlier_pages in (2, 12):
                with self.subTest(backend=backend, earlier_pages=earlier_pages):
                    output = self.root / f"{backend}-{earlier_pages}"
                    earlier = self.render(backend, earlier_pages, output)
                    self.assertEqual(earlier_pages, earlier["PageCount"])

                    evidence = self.render(backend, 1, output)

                    self.assert_render_is(evidence, output, backend, ["page-1.png"])
                    self.assertEqual(
                        ["page-1.png", "render-evidence.json"],
                        sorted(path.name for path in output.iterdir()),
                    )

    def test_other_files_in_the_folder_stay_and_are_not_pages(self):
        others = {
            "page-cover.png",
            "page-1-draft.png",
            "page-1.jpg",
            "front-page-1.png",
            "source.pdf",
            "render-evidence.json.bak",
            "older/page-1.png",
        }
        for backend in PLATFORMS:
            with self.subTest(backend=backend):
                output = self.root / backend
                (output / "older").mkdir(parents=True)
                for name in others:
                    (output / name).write_text("not a render's")
                self.render(backend, 2, output)

                evidence = self.render(backend, 1, output)

                self.assert_render_is(evidence, output, backend, ["page-1.png"])
                files = [path for path in output.rglob("*") if path.is_file()]
                self.assertEqual(
                    others,
                    {path.relative_to(output).as_posix() for path in files if path.read_bytes() == b"not a render's"},
                )
                self.assertEqual(len(others) + 2, len(files))

    def test_pages_word_left_before_it_failed_are_not_part_of_the_libreoffice_render(self):
        for backend in (WINDOWS_WORD, MACOS_WORD):
            with self.subTest(backend=backend):
                output = self.root / backend
                self.word_fails_after_pages = 3

                evidence = self.render(backend, 1, output)

                self.assertIn("Word broke off", evidence["WordAttemptError"])
                self.assert_render_is(evidence, output, LIBREOFFICE, ["page-1.png"])
                self.assertEqual(
                    ["page-1.png", "render-evidence.json"],
                    sorted(path.name for path in output.iterdir()),
                )

    def test_a_failed_render_leaves_no_evidence(self):
        # Each entry: route, page count of the DOCX, and what makes the render fail.
        failures = {
            "no renderer": (LIBREOFFICE, 1, {"soffice_path": None}, "could not be located"),
            "fallback denied": (LIBREOFFICE, 1, {"fallback_policy": "deny"}, "WORD_RENDER_BLOCKED"),
            "missing DOCX": (LIBREOFFICE, None, {}, "does not exist"),
            "LibreOffice made no pages": (LIBREOFFICE, 0, {}, "without producing"),
            "Word failed on Windows, fallback denied": (
                WINDOWS_WORD, 1, {"fallback_policy": "deny"}, "WORD_RENDER_BLOCKED",
            ),
            "Word failed on macOS, no LibreOffice": (MACOS_WORD, 1, {"soffice_path": None}, "Word broke off"),
        }
        for name, (backend, pages, options, message) in failures.items():
            with self.subTest(name):
                output = self.root / name
                self.word_fails_after_pages = None
                self.render(backend, 2, output)
                self.assertTrue((output / "render-evidence.json").is_file())

                self.word_fails_after_pages = 3
                with self.assertRaisesRegex(self.renderer.RenderError, message):
                    self.render(backend, pages, output, **options)

                self.assertFalse((output / "render-evidence.json").exists())

    def test_a_page_that_cannot_be_removed_stops_the_render(self):
        """Going on would report the page as this render's; the command line only expects RenderError."""

        output = self.root / "output"
        self.render(LIBREOFFICE, 1, output)
        # No system removes a folder as if it were a file, so this page cannot go away.
        (output / "page-2.png").mkdir()

        with self.assertRaisesRegex(self.renderer.RenderError, "page-2.png"):
            self.render(LIBREOFFICE, 1, output)

        self.assertFalse((output / "render-evidence.json").exists())

    def test_word_leftovers_that_cannot_be_removed_do_not_hide_why_word_failed(self):
        """Callers tell a Word failure from other failures by its message, and strict ones by its code."""

        def word_leaves_a_page_nothing_can_remove(command, timeout=None):
            result = self.run_program(command, timeout)
            if result.returncode != 0:
                (output / "page-4.png").mkdir()
            return result

        self.word_fails_after_pages = 3
        for policy, code in (("deny", r"\[WORD_RENDER_BLOCKED\].*"), ("allow", "")):
            with self.subTest(policy=policy):
                output = self.root / policy
                with self.assertRaisesRegex(self.renderer.RenderError, f"{code}Word broke off.*page-4.png"):
                    self.render(
                        MACOS_WORD, 1, output, fallback_policy=policy, run=word_leaves_a_page_nothing_can_remove
                    )

                self.assertFalse((output / "render-evidence.json").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
