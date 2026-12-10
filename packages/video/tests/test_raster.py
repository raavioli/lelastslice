"""raster.mjs gives the pin the big sprite size it meant to (LLS-97)."""
import re

from lls_video import paths

SRC = (paths.PACKAGE / "lls_video" / "raster.mjs").read_text()


def hi():
    return re.compile(re.search(r"const HI = /(.*)/\n", SRC).group(1))


def test_the_pin_is_rasterised_at_the_high_size():
    # raster.mjs tests the file name, extension included
    assert hi().search("pin.svg")
    assert hi().search("pinned-scrap.svg")
    assert hi().search("recipe-card-margherita.svg")


def test_the_high_size_pattern_does_not_catch_a_look_alike():  # negative control
    assert not hi().search("pinwheel.svg")
    assert not hi().search("spin.svg")
    assert not hi().search("pizza-margherita-family.svg")
