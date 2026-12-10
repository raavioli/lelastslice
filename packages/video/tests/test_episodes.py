"""The episodes the tests know are the episodes on disk, and each cites a plan in the repo (LLS-97)."""
import re

from episodes import EPISODES
from lls_video import defaults, episode, paths

COURSE = "math-101"


def folders(root):
    return {p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith((".", "__"))}


def test_the_registry_equals_the_episode_folders():
    assert folders(paths.PACKAGE / "episodes" / COURSE) == set(EPISODES)


def test_an_unregistered_folder_fails(tmp_path):  # negative control
    root = tmp_path / "episodes"
    for name in [*EPISODES, "extra"]:
        (root / name).mkdir(parents=True)
    assert folders(root) != set(EPISODES)


STALE_CITATION = re.compile(r"\bv3\b|flow-review")


def test_the_citation_scan_flags_a_stale_plan_name():  # negative control
    assert STALE_CITATION.search("staged from flow-review.md section 2")
    assert STALE_CITATION.search("the v3 script")
    assert not STALE_CITATION.search("staged from flow-plan.md section 2")


def test_each_episode_keeps_its_plan_and_cites_it(ep):
    assert (ep.code_dir / "flow-plan.md").is_file()
    script = episode.load_script(ep)
    assert "flow-plan.md" in script.__doc__, "the script's docstring names its plan"
    for name in ("script", "scenes"):
        text = (ep.code_dir / f"{name}.py").read_text()
        assert not STALE_CITATION.search(text), f"{name}.py cites a plan that is not in the repo"


def test_staged_silence_counts_pre_post_and_holds_less_the_end_card():
    segs = [{"pre": 5.0, "post": 0.8, "holds": []}, {"pre": 0, "post": 3.0 + 2.0, "holds": [("w", 1, 1.5)]}]
    assert abs(defaults.staged_silence(segs, 3.0) - (5.0 + 0.8 + 5.0 + 1.5 - 3.0)) < 1e-9
    assert abs(defaults.staged_silence(segs, end_card=0.0) - (5.0 + 0.8 + 5.0 + 1.5)) < 1e-9   # control


def assigned(ep, name):
    """True when the episode's own script.py assigns the setting, so it may differ from the default."""
    return re.search(rf"^{name}\s*=", (ep.code_dir / "script.py").read_text(), re.M) is not None


def test_a_setting_the_episode_does_not_assign_is_the_shared_default(ep):
    script = episode.load_script(ep)
    for name in ("SPEED", "END_CARD", "SECTIONS"):
        if not assigned(ep, name):
            assert getattr(script, name) == getattr(defaults, name), name


def test_an_override_of_end_card_is_used_by_the_script(ep, monkeypatch):
    """segments() adds END_CARD to the last segment and staged_silence takes it off; both must see the override."""
    script = episode.load_script(ep)
    base = script.segments()
    monkeypatch.setattr(script, "END_CARD", 5.0)
    longer = script.segments()          # its own silence asserts fail when the two disagree on END_CARD
    assert longer[-1]["post"] == base[-1]["post"] + 2.0
    assert abs(script.staged_silence(longer, script.END_CARD) - script.staged_silence(base, 3.0)) < 1e-9


def test_an_override_of_sections_is_used_by_the_story(ep, monkeypatch):
    script = episode.load_script(ep)
    first = script.story()
    monkeypatch.setattr(script, "SECTIONS", list(reversed(script.SECTIONS)))
    assert script.story() != first
    assert sorted(script.story()) == sorted(first)       # the same panels, in the other order
