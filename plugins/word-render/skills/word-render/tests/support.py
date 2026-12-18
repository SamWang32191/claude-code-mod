"""Shared by the render_docx test files: sample documents, the script under test, and the real tools."""

import importlib.util
import shutil
import sys
from pathlib import Path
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


REAL_SOFFICE = load_renderer_module().resolve_soffice(None)
REAL_PDFTOPPM = shutil.which("pdftoppm")
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
