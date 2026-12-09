"""The poster is drawn while the title card is fully shown (LLS-97).

The card builds up until scenes.TITLE_BUILT and slides off from scenes.TITLE_HOLD, so
the poster time must lie between the two.
"""
import ast
import inspect

from lls_video import episode


def shown(t, built, hold):
    return built <= t <= hold


def test_the_poster_time_is_inside_the_card_window(ep):
    scenes, script = episode.load_scenes(ep), episode.load_script(ep)
    assert 0 < scenes.TITLE_BUILT < scenes.TITLE_HOLD
    assert shown(script.POSTER_T, scenes.TITLE_BUILT, scenes.TITLE_HOLD), script.POSTER_T
    first = script.segments()[0]
    assert script.POSTER_T < first["pre"] + first["post"]       # inside segment s01


def test_the_old_poster_time_is_outside_the_window(ep):  # negative control: the card had slid off
    scenes, script = episode.load_scenes(ep), episode.load_script(ep)
    first = script.segments()[0]
    old = first["pre"] + first["post"] - 1 / 30
    assert not shown(old, scenes.TITLE_BUILT, scenes.TITLE_HOLD)


def animation_ends(scenes):
    """(start + duration) of every k.p(start, duration) in title_card, constants resolved."""
    tree = ast.parse(inspect.getsource(scenes.title_card).lstrip())
    ends = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "p" and len(node.args) == 2:
            at, dur = (eval(compile(ast.Expression(a), "<arg>", "eval"), vars(scenes)) for a in node.args)
            ends.append(at + dur)
    return ends


def test_no_title_animation_ends_after_title_built(ep):
    scenes = episode.load_scenes(ep)
    ends = animation_ends(scenes)
    assert len(ends) >= 5, ends                      # the card has five timed pieces
    assert max(ends) <= scenes.TITLE_BUILT + 1e-9, (max(ends), scenes.TITLE_BUILT)


def test_the_scan_sees_a_late_animation(ep):  # negative control
    scenes = episode.load_scenes(ep)
    assert max(animation_ends(scenes)) >= scenes.TITLE_BUILT - 1e-9      # the last line ends exactly at it
    assert 1.5 + 0.6 + 1.0 > scenes.TITLE_BUILT                           # a later animation would exceed it
