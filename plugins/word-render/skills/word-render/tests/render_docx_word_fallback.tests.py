# The second test that runs the real LibreOffice. It has its own file so that it runs
# alongside the one in render_docx.tests.py: each takes about two seconds.
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from support import PNG_SIGNATURE, REAL_PDFTOPPM, REAL_SOFFICE, load_renderer_module, write_one_page_docx


class WordFailureFallbackTests(unittest.TestCase):
    def setUp(self):
        self.renderer = load_renderer_module()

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


if __name__ == "__main__":
    unittest.main(verbosity=2)
