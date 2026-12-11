"""Slow tests (a full rebuild of an episode) are skipped unless --runslow is given."""
import pytest


def pytest_addoption(parser):
    parser.addoption("--runslow", action="store_true", default=False, help="run the slow rebuild tests")


def pytest_configure(config):
    config.addinivalue_line("markers", "slow: a full rebuild (kit, narration, render); needs the speech group")


def pytest_collection_modifyitems(config, items):
    if config.getoption("--runslow"):
        return
    skip = pytest.mark.skip(reason="a full rebuild takes minutes and needs the speech group; run with --runslow")
    for item in items:
        if item.get_closest_marker("slow"):
            item.add_marker(skip)


from lls_video import episode as _episode, paths as _paths   # noqa: E402

from episodes import EPISODES   # noqa: E402


@pytest.fixture(params=sorted(EPISODES))
def ep(request):
    return _paths.Episode("math-101", request.param)


@pytest.fixture
def panels(ep):
    return EPISODES[ep.episode][0]


@pytest.fixture
def script(ep):
    return _episode.load_script(ep)
