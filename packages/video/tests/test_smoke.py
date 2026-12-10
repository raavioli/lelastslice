"""The modules import and every episode's scenes load, with no render (LLS-97)."""
from lls_video import build, episode


def test_engine_and_build_import_and_scenes_load(ep):
    scenes = episode.load_scenes(ep)
    assert callable(scenes.draw)
    assert callable(build.render) and callable(build.stamp)


def test_main_refuses_a_call_with_no_command():
    assert build.main([]) == 2
    assert build.main(["render"]) == 2
    assert build.main(["nonsense", "math-101", "matrices"]) == 2  # control: an unknown command is refused too
