#!/usr/bin/env python3
"""Parse a PDF resume using MinerU → output markdown text to stdout as JSON."""

import json
import subprocess
import sys
import tempfile
from pathlib import Path


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: parse-resume.py <pdf_path>"}))
        sys.exit(1)

    pdf_path = Path(sys.argv[1])
    if not pdf_path.exists():
        print(json.dumps({"error": f"File not found: {pdf_path}"}))
        sys.exit(1)

    with tempfile.TemporaryDirectory() as tmpdir:
        result = subprocess.run(
            ["mineru", "-p", str(pdf_path), "-o", tmpdir, "-m", "auto"],
            capture_output=True,
            text=True,
            timeout=120,
        )

        if result.returncode != 0:
            print(json.dumps({
                "error": f"MinerU failed: {result.stderr[:500]}",
            }))
            sys.exit(1)

        # MinerU outputs to <output>/<filename_without_ext>/auto/<filename>.md
        output_dir = Path(tmpdir)
        md_files = list(output_dir.rglob("*.md"))

        if not md_files:
            print(json.dumps({"error": "No markdown output generated"}))
            sys.exit(1)

        # Use the largest .md file (the main content)
        md_file = max(md_files, key=lambda f: f.stat().st_size)
        text = md_file.read_text(encoding="utf-8")

        print(json.dumps({
            "text": text,
            "source": str(md_file.name),
            "chars": len(text),
        }))


if __name__ == "__main__":
    main()
