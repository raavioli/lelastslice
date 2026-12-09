"""No build input lives in git ignored scratch: the package reads only from the repo (LLS-97)."""
import re
from pathlib import Path

import pytest

from lls_video import paths

PKG = Path(__file__).resolve().parents[1]
SOURCES = [p for sub in ("lls_video", "kit", "episodes") for p in (PKG / sub).rglob("*")
           if p.suffix in {".py", ".mjs"} and "__pycache__" not in p.parts]
# a scan of the package for paths that leave it: scratch, another lane, or a climb of parents
FORBIDDEN = [
    (re.compile(r"scratch"), "a path into the scratch folder"),
    (re.compile(r"\.claude/worktrees"), "a path into a lane"),
    (re.compile(r"(\.parent){4,}|(\.\./){4,}"), "a climb of four or more parents (raster.mjs needs three, to reach apps/web)"),
]


def offences(text):
    return [why for rx, why in FORBIDDEN if rx.search(text)]


def test_sources_are_found():
    assert len(SOURCES) >= 10, SOURCES


@pytest.mark.parametrize("src", SOURCES, ids=lambda p: str(p.relative_to(PKG)))
def test_no_source_names_a_path_outside_the_package(src):
    assert offences(src.read_text()) == [], src


def test_the_scan_catches_a_scratch_path():  # negative control
    assert offences('X = Path("/repo/scratch/content-session/lecture.json")') != []
    assert offences("EPISODE = ROOT.parent.parent.parent.parent / 'x'") != []
    assert offences("fine = PACKAGE / 'fonts'") == []


def test_every_input_dir_is_inside_the_repo_and_not_scratch(ep):
    dirs = ep.input_dirs()
    assert dirs, "an episode has input dirs"
    for d in dirs:
        assert d.exists(), d
        d.resolve().relative_to(paths.REPO)           # raises when outside the repo
        assert "scratch" not in d.resolve().relative_to(paths.REPO).parts, d
    assert paths.REPO / "courses/math-101/episodes" / ep.episode in dirs
