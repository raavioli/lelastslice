# Episode video

Status: spec for LLS-82, 2026-12-09. Decision-37 gives each episode a
video with captions; decision-38 settles where the files live. This spec
states the entry in `lecture.json` and the validator rules that check it.
Serving the video is in `docs/specs/episode-pages.md`, "Episode video,
served with seeking".

## Where the files live

- The MP4 lives outside git, in the media folder the server serves
  (`MEDIA_DIR`). The episode names it by a media key.
- The captions (WebVTT) and the poster image live in git, in the episode
  folder, such as `episodes/<slug>/video/`.

## The entry

An optional `video` object in an episode's `lecture.json`. An episode with
none has no video and stays valid. When present, all four keys are
required and no other key is allowed:

```json
{
  "video": {
    "file": "math-101/vectors.mp4",
    "captions": "video/captions.vtt",
    "poster": "video/poster.png",
    "durationSeconds": 433
  }
}
```

| Key | Rule |
| --- | --- |
| `file` | A media key: a path relative to the media folder, ending `.mp4`. |
| `captions` | A path relative to the episode folder, ending `.vtt`. |
| `poster` | A path relative to the episode folder, ending `.png`, `.jpg`, `.jpeg` or `.webp`. |
| `durationSeconds` | A number greater than 0. |

Every path is plain lowercase ASCII: it is segments joined by `/`, and
each segment starts with a letter or digit and holds only `a` to `z`, `0`
to `9`, dot, underscore and hyphen. So a path has no empty, `.` or `..`
segment, no scheme, no leading slash, no backslash, no `%`, `?`, `#`,
space, `:`, `~`, control or non ASCII character, and no capital, which
also makes the extensions lower case and keeps `captions.vtt` and
`Captions.vtt` from being two names for one file.

## Validator rules

The shape rules above are schema rules, reported under `schema`: a missing
or extra key at `/video`, and a wrong value at `/video/file`,
`/video/captions`, `/video/poster` or `/video/durationSeconds`. Two more
rules read the files, reported on the episode's `lecture.json` and naming
the episode and the field:

1. `video-file`: the `captions` file and the `poster` file exist in the
   episode folder, found by their exact name (so a wrong case fails on
   every disk), and are regular files. No name on the path, from the
   episode folder down to the file, may be a link. The file's real path
   must also lie inside the course's real folder (the folder itself plus a
   separator, so a sibling folder whose name starts the same does not
   count), which catches a linked episode or `episodes` folder. This is
   the validator's own rule and is stricter than the server's still
   figure check, which refuses a link as the final name only and then
   contains by real path. A path that names a folder is reported as a
   folder, a file used as a folder as a file, and a folder that cannot be
   read or searched with its error code, such as `EACCES`. The MP4 is not
   checked, since it is not in git.
2. `video-captions`: the captions are WebVTT: the text is UTF 8 and
   starts with `WEBVTT`, after one optional byte order mark, followed by
   the end of the file, a space, a tab or a line break. A file that is
   not UTF 8 is refused under the same rule, and a captions file that
   cannot be read is reported as a read error with its error code.

Tests: `packages/course-format/test/video.test.ts`.
