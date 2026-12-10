"""episode.py keys its module cache on the resolved file, so look-alike names stay apart (LLS-97)."""
from lls_video import episode, paths


def make(root, course, name, value):
    d = root / "episodes" / course / name
    d.mkdir(parents=True)
    (d / "script.py").write_text(f"VALUE = {value}\n")


def test_hyphen_and_underscore_names_do_not_share_a_module(tmp_path, monkeypatch):
    monkeypatch.setattr(paths, "PACKAGE", tmp_path)
    make(tmp_path, "math-101", "x", 1)
    make(tmp_path, "math_101", "x", 2)
    one = episode.load_script(paths.Episode("math-101", "x"))
    two = episode.load_script(paths.Episode("math_101", "x"))
    assert (one.VALUE, two.VALUE) == (1, 2)
