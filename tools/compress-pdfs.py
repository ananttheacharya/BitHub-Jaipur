#!/usr/bin/env python3
"""Compress PDFs over a size cap using Ghostscript while verifying page counts.

Usage:
  python3 tools/compress-pdfs.py <input.pdf> [output.pdf] [--max-mib 25]
If output.pdf is omitted, compresses in place via a temporary sibling file.
"""

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MIB = 1024 * 1024


def page_count(pdf_path: Path):
    try:
        res = subprocess.run(
            ["pdfinfo", str(pdf_path)],
            capture_output=True,
            text=True,
            timeout=20,
        )
        match = re.search(r"Pages:\s+(\d+)", res.stdout)
        return int(match.group(1)) if match else None
    except Exception:
        return None


def run_gs(src: Path, dst: Path, preset: str, dpi: int | None = None, jpeg_q: int = 75) -> bool:
    cmd = [
        "gs",
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.5",
        f"-dPDFSETTINGS={preset}",
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        "-dDetectDuplicateImages=true",
        "-dCompressFonts=true",
        "-dSubsetFonts=true",
        "-dAutoRotatePages=/None",
    ]
    if dpi is not None:
        cmd += [
            "-dDownsampleColorImages=true",
            f"-dColorImageResolution={dpi}",
            "-dColorImageDownsampleType=/Bicubic",
            "-dColorImageDownsampleThreshold=1.0",
            "-dDownsampleGrayImages=true",
            f"-dGrayImageResolution={dpi}",
            "-dGrayImageDownsampleType=/Bicubic",
            "-dGrayImageDownsampleThreshold=1.0",
            "-dDownsampleMonoImages=true",
            f"-dMonoImageResolution={max(dpi, 150)}",
            "-dAutoFilterColorImages=false",
            "-dColorImageFilter=/DCTEncode",
            "-dAutoFilterGrayImages=false",
            "-dGrayImageFilter=/DCTEncode",
            f"-dJPEGQ={jpeg_q}",
        ]
    cmd += [f"-sOutputFile={dst}", str(src)]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        return res.returncode == 0 and dst.exists() and dst.stat().st_size > 0
    except Exception:
        return False


def compress_pdf(src: Path, dst: Path, max_mib: float = 24.5) -> dict:
    orig_size = src.stat().st_size
    orig_pages = page_count(src)
    max_bytes = int(max_mib * MIB)

    if orig_size <= max_bytes:
        if src.resolve() != dst.resolve():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
        return {
            "status": "skipped",
            "orig_bytes": orig_size,
            "final_bytes": orig_size,
            "pages": orig_pages,
        }

    if not shutil.which("gs"):
        raise RuntimeError("Ghostscript (gs) is required to compress PDFs.")

    attempts = [
        ("/ebook", 140, 72),
        ("/ebook", 110, 62),
        ("/screen", 96, 52),
        ("/screen", 78, 45),
    ]

    best_tmp = None
    best_size = orig_size
    used_profile = None

    with tempfile.TemporaryDirectory(prefix="bithub-gs-") as tmpdir:
        tmp_root = Path(tmpdir)
        for idx, (preset, dpi, q) in enumerate(attempts):
            cand = tmp_root / f"cand_{idx}.pdf"
            if not run_gs(src, cand, preset, dpi=dpi, jpeg_q=q):
                continue
            cand_pages = page_count(cand)
            if orig_pages is not None and cand_pages != orig_pages:
                continue
            cand_size = cand.stat().st_size
            if cand_size < best_size:
                best_size = cand_size
                best_tmp = cand
                used_profile = f"{preset}@{dpi}dpi/q{q}"
            if cand_size <= max_bytes:
                break

        dst.parent.mkdir(parents=True, exist_ok=True)
        if best_tmp is not None and best_size < orig_size:
            shutil.move(str(best_tmp), str(dst))
            return {
                "status": "compressed",
                "profile": used_profile,
                "orig_bytes": orig_size,
                "final_bytes": best_size,
                "pages": orig_pages,
                "under_cap": best_size <= max_bytes,
            }

        if src.resolve() != dst.resolve():
            shutil.copy2(src, dst)
        return {
            "status": "unchanged",
            "orig_bytes": orig_size,
            "final_bytes": orig_size,
            "pages": orig_pages,
            "under_cap": False,
        }


def main():
    parser = argparse.ArgumentParser(description="Compress a PDF under the BitHub size cap.")
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path, nargs="?")
    parser.add_argument("--max-mib", type=float, default=24.0)
    args = parser.parse_args()

    out = args.output or args.input
    info = compress_pdf(args.input, out, max_mib=args.max_mib)
    print(
        f"{args.input.name}: {info['status']} "
        f"{info['orig_bytes']/MIB:.2f} MiB -> {info['final_bytes']/MIB:.2f} MiB "
        f"({info.get('profile') or '-'}, pages={info['pages']})"
    )


if __name__ == "__main__":
    main()
