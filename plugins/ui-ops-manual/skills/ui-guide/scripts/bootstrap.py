#!/usr/bin/env python3
"""Create the dedicated venv used by the Claude Code copy of the ui-guide skill.

The skill's scripts need the Python standard library plus Pillow; python-docx
is installed as the DOCX builder for sessions without a ``docx`` skill.

Usage:
    python3 <skill>/scripts/bootstrap.py [--venv DIR] [--python PYTHON]

Default venv location: ~/.claude/venvs/ui-ops-manual
Idempotent: an existing venv that already imports both packages is reused
without contacting the package index.  The last line printed is
``VENV_PYTHON=<interpreter>``; run every skill script with that interpreter.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

DEFAULT_VENV = "~/.claude/venvs/ui-ops-manual"
REQUIREMENTS = ("Pillow", "python-docx")
PROBE = "import docx, PIL; print('Pillow', PIL.__version__); print('python-docx', docx.__version__)"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Bootstrap the venv for the ui-guide skill.")
    parser.add_argument("--venv", default=DEFAULT_VENV, help="Directory of the venv.")
    parser.add_argument(
        "--python",
        default=sys.executable,
        help="Base interpreter used to create the venv (default: the current interpreter).",
    )
    return parser.parse_args()


def venv_python(venv_dir: Path) -> Path:
    if sys.platform == "win32":
        return venv_dir / "Scripts" / "python.exe"
    return venv_dir / "bin" / "python"


def probe(python: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(python), "-c", PROBE],
        check=False,
        capture_output=True,
        text=True,
    )


def run(command: list[str]) -> None:
    print("+ " + " ".join(command))
    subprocess.run(command, check=True)


def main() -> int:
    args = parse_args()
    venv_dir = Path(args.venv).expanduser().resolve()
    python = venv_python(venv_dir)

    if not python.exists():
        print(f"Creating venv at {venv_dir} ...")
        run([args.python, "-m", "venv", str(venv_dir)])

    result = probe(python)
    if result.returncode != 0:
        run([str(python), "-m", "pip", "install", "--quiet", *REQUIREMENTS])
        result = probe(python)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        print(f"bootstrap.py: venv at {venv_dir} cannot import {', '.join(REQUIREMENTS)}", file=sys.stderr)
        return 1

    print(result.stdout, end="")
    print(f"VENV_PYTHON={python}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
