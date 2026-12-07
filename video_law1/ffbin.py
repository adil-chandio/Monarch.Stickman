#!/usr/bin/env python3
"""ffbin.py — one place that finds ffmpeg.

Every build script here used to hard-code something like

    FF = "/tmp/v/lib/python3.11/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v7.0.2"

That path only exists inside the throw-away sandbox the file was written in:
on any other machine (and in every later session) every script died with
`FileNotFoundError`.  It is also the reason the v3/v4/v6/v7 renders were never
reproducible.  This module resolves the binary the portable way:

    1. $FFMPEG                 — explicit override
    2. ffmpeg on $PATH         — system install
    3. imageio-ffmpeg's bundled binary (any python version / any version tag)
    4. import imageio_ffmpeg   — ask the package

Usage in a script:

    from ffbin import FF          # resolved at import time
    # or
    from ffbin import ffmpeg; FF = ffmpeg()
"""
import glob
import os
import shutil
import sys


def _candidates():
    env = os.environ.get("FFMPEG") or os.environ.get("FFMPEG_BIN")
    if env:
        yield env
    p = shutil.which("ffmpeg")
    if p:
        yield p
    patterns = [
        "/tmp/*/lib/python*/site-packages/imageio_ffmpeg/binaries/ffmpeg-*",
        "/usr/local/lib/python*/site-packages/imageio_ffmpeg/binaries/ffmpeg-*",
        os.path.expanduser(
            "~/.local/lib/python*/site-packages/imageio_ffmpeg/binaries/ffmpeg-*"
        ),
        os.path.expanduser(
            "~/Library/Python/*/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-*"
        ),
        # Windows / macOS wheels
        "/tmp/*/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-*",
    ]
    for pat in patterns:
        hits = sorted(glob.glob(pat))
        # sort by the version digits at the end so we take the newest build
        if hits:
            yield hits[-1]


def ffmpeg() -> str:
    for cand in _candidates():
        if cand and os.path.isfile(cand) and os.access(cand, os.X_OK):
            return cand
    try:  # last resort: the package knows where its own binary is
        import imageio_ffmpeg  # type: ignore

        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.isfile(exe):
            return exe
    except Exception:
        pass
    sys.exit(
        "ffmpeg not found.\n"
        "  fix:  pip install imageio-ffmpeg      (bundles a binary)\n"
        "     or  FFMPEG=/path/to/ffmpeg python render_v3.py full"
    )


FF = ffmpeg()

if __name__ == "__main__":
    print(FF)
