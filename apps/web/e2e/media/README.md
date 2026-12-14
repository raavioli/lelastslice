# Media for the browser tests

`apps/web/e2e/fixtures.ts` serves these files to the browser tests. Only
`clip.mp4` is shared: it is the MP4 of every mocked episode with a video
entry. The captions and the poster of a mocked episode come from its own
episode folder under `courses/`, unless the test sets `served.media`, as
`serveVideoEpisode` does for `apps/web/e2e/video.spec.ts`; then they are
`captions.vtt` and `poster.png` here.

- `clip.mp4`: three seconds of a test pattern, 320 by 180, AV1 with no
  sound, about 18 KB. The real episodes are H.264 with AAC, which the
  LLS-84 plan found the Chromium that Playwright bundles cannot decode
  in CI, and their MP4s are kept outside git (decision-38).
- `captions.vtt`: three cues, one for each second of the clip.
- `poster.png`: one flat frame in the paper colour.

Made with ffmpeg 9.1 and its SVT-AV1 encoder:

```sh
ffmpeg -f lavfi -i "testsrc2=size=320x180:rate=10:duration=3" -an \
  -c:v libsvtav1 -preset 8 -crf 50 -g 10 -pix_fmt yuv420p \
  -movflags +faststart clip.mp4
ffmpeg -f lavfi -i "color=c=0xf8f0df:size=320x180" -frames:v 1 poster.png
```

Another encoder version gives other bytes; the tests read only the
length and that the clip plays.
