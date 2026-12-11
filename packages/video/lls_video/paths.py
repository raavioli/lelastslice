"""Where an episode's inputs and outputs live (LLS-97).

Inputs: the lecture in courses/<course>/episodes/<episode>/, the scene code in
packages/video/episodes/<course>/<episode>/, the kit generator, the fonts. All
inside the repo. Outputs: intermediates under packages/video/build/ (ignored),
the MP4 in the media folder (ignored), captions and poster beside the lecture
(tracked). Every output path segment obeys the LLS-82 rule.
"""
import os
import re
from dataclasses import dataclass
from pathlib import Path

PACKAGE = Path(__file__).resolve().parent.parent   # packages/video
REPO = PACKAGE.parent.parent
BUILD = PACKAGE / "build"
FONTS = PACKAGE / "fonts"
KIT_GEN = PACKAGE / "kit" / "gen"
SEGMENT = re.compile(r"[a-z0-9][a-z0-9._-]*")      # LLS-82: one path segment of an output


def check_segment(name):
    """The name when it is a valid output path segment, else ValueError."""
    if not isinstance(name, str) or not SEGMENT.fullmatch(name):
        raise ValueError(f"{name!r} is not a path segment matching [a-z0-9][a-z0-9._-]*")
    return name


def media_dir():
    """MEDIA_DIR when set (a relative one is under the repo root), else <repo>/media."""
    d = Path(os.environ.get("MEDIA_DIR") or "media")
    return d if d.is_absolute() else REPO / d


@dataclass(frozen=True)
class Episode:
    course: str
    episode: str
    media: Path | None = None   # the media folder; the MEDIA_DIR setting when None

    def __post_init__(self):
        check_segment(self.course)
        check_segment(self.episode)

    @property
    def code_dir(self):
        return PACKAGE / "episodes" / self.course / self.episode

    @property
    def lecture_dir(self):
        return REPO / "courses" / self.course / "episodes" / self.episode

    @property
    def build_dir(self):
        return BUILD / self.course / self.episode

    @property
    def mp4(self):
        return (self.media or media_dir()) / self.course / check_segment(f"{self.episode}.mp4")

    @property
    def captions(self):
        return self.lecture_dir / "video" / "captions.vtt"

    @property
    def poster(self):
        return self.lecture_dir / "video" / "poster.png"

    def video_entry(self, seconds):
        """The `video` object of this episode's lecture.json (docs/specs/episode-video.md)."""
        return {
            "file": self.mp4.relative_to(self.media or media_dir()).as_posix(),
            "captions": self.captions.relative_to(self.lecture_dir).as_posix(),
            "poster": self.poster.relative_to(self.lecture_dir).as_posix(),
            "durationSeconds": seconds,
        }

    def output_root(self, out):
        """The folder an output path is measured from: the media folder or the repo."""
        return (self.media or media_dir()) if out == self.mp4 else REPO

    def input_dirs(self):
        return [self.code_dir, self.lecture_dir, FONTS, KIT_GEN]
