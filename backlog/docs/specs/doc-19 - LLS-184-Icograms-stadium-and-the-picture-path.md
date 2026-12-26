---
id: doc-19
title: LLS-184 Icograms stadium, the private art store and the picture path
type: specification
created_date: '2026-12-26 22:51'
---

Status: spec for LLS-184, written 2026-12-26 for a Sonnet builder, test
first. It states how one exported picture from Icograms (icograms.com) is
kept out of this public repository and out of every published image,
added to the pilot on this Mac at deploy time, loaded by the page at run
time, placed on the campus grid as one draw list item, guarded by the
licence checks of decision-54, credited on the page, and how the stadium
becomes that picture at a footprint in proportion with the other places.
Section 8 holds the founder's rulings of 2026-12-26 on its three questions.

Out of this slice: any course building or other place drawn from Icograms
(the founder judges the mixed look on the pilot first), recolouring of any
kind, a picture in a place window, and the paid licence. Internet hosting
needs an art step of its own, out of scope here.

## Settled

1. The art lives in the private repository `raavioli/lelastslice-art`
   (measured 2026-12-26 with `gh repo view`: `PRIVATE`, empty).
   `raavioli/lelastslice` is public, so no export is ever committed to it.
   A file served on a page is display, which the licence allows.
2. The founder exports each picture by hand, signed in at
   icograms.com/designer; there is no API. The first export, the stadium,
   comes as SVG or as a PNG of at most 800 pixels with a transparent
   background. Both formats are supported; neither is assumed.
3. The file is shown exactly as exported, scaled uniformly only: no
   recolouring, no cutting, no reshaping, no CSS or SVG filter, no opacity,
   no blend mode. One picture serves every theme. Measured 2026-12-26: the
   campus has no dark theme in `tokens.css`, `iso.css` or `styles.css`
   (no `prefers-color-scheme`), and `iso.css` uses no filter.
4. Without the key or the files (a fork, a contributor, a run without the
   secret) the campus keeps the drawn stadium and says so. Every test
   passes with and without the art. Since the ruling on question 1, no
   published build ever holds the art, so the step that says so is the
   pilot's deploy and the page's console (sections 1 and 3).
5. Guards after Pagodux decision-89: a checksum per file, a manifest marking
   each asset with its source and a flag that it may not be used
   commercially, and a check that refuses a build marked commercial while
   a flagged asset remains.
6. A visible credit link to icograms.com on every page that shows
   Icograms art.
7. The stadium footprint is doc-18 section 4's: 20 by 14 (section 6).

## 1. The file store

### The private repository

```text
raavioli/lelastslice-art
  README.md              private, never forked or made public; what the
                         licence allows, quoted with the date it was read
  manifest.json          every asset, one entry each (format below)
  icograms/
    stadium/
      stadium.svg        or stadium.png, the founder's export, byte exact
```

Claude creates the README and a manifest with `"assets": []` first, then
adds each export the founder hands over, in a commit of that repository
only. Nothing from it is ever copied into `raavioli/lelastslice`, and no
script writes into the public tree except the gitignored folder below.

### The manifest

```json
{
  "version": 1,
  "assets": [
    {
      "id": "stadium",
      "place": "stadium",
      "file": "icograms/stadium/stadium.svg",
      "type": "image/svg+xml",
      "sha256": "64 lowercase hex",
      "source": "icograms.com designer, exported signed in by the founder, 2026-12-27",
      "licence": "icograms-basic",
      "nonCommercial": true,
      "credit": { "name": "Icograms", "href": "https://icograms.com" },
      "size": [800, 560],
      "anchor": { "back": [400, 210], "right": [700, 360], "front": [400, 510], "left": [100, 360] },
      "footprint": { "w": 20, "d": 14 }
    }
  ]
}
```

- `type`: `image/svg+xml` or `image/png`, matching the extension.
- `licence`: `icograms-basic` or `own` (our own drawing, used by the test
  fixture). Any other value is refused.
- `size`: the PNG's pixel width and height (read from its IHDR), or the
  SVG's `viewBox` width and height. `anchor` is in the same units, y down.
- `anchor`: where the four corners of the footprint fall in the image:
  `back` (the top corner, world x0 y0), `right` (x1 y0), `front` (x1 y1),
  `left` (x0 y1). Claude measures them from the export.
- `footprint`: world units along x (`w`) and y (`d`).

### The pin and the key

- `deploy/art.ref` (public, one line): the 40 hex commit of
  `raavioli/lelastslice-art` that builds use. Bumping it is a public PR, so
  no change of bytes reaches the pilot unreviewed.
- The key: a read only deploy key on `raavioli/lelastslice-art`, stored as
  the repository secret **`LLS_ART_DEPLOY_KEY`** of `raavioli/lelastslice`.
  A deploy key is scoped to one repository, reads only unless written
  with `--allow-write`, and is tied to no person; a fine grained token is
  not used. Claude makes it: `ssh-keygen -t ed25519 -N ''` into the
  scratchpad, `gh repo deploy-key add` the public half to the art
  repository, `gh secret set LLS_ART_DEPLOY_KEY -R raavioli/lelastslice`
  from the private half, then deletes both files and says so.

### Where it goes, and where it never goes

The ruling on question 1: the public web image stays free of art, and
nothing that holds the art is ever pushed to any registry or uploaded as
an artifact. The art reaches one place only, the pilot on this Mac, at
deploy time; hosted CI fetches it only to test the art path.

- In the tree: `apps/web/.art/` (the manifest at its root, the `icograms/`
  folder beside it), for tests only. Root `.gitignore` gains
  `/apps/web/.art/`; root `.dockerignore` gains `apps/web/.art`, so no
  image build ever sees it.
- `apps/web/scripts/art-fetch.sh <dir>`: reads `deploy/art.ref`, fetches
  that commit's tarball with
  `gh api repos/raavioli/lelastslice-art/tarball/<ref>`, and writes only
  `manifest.json` and `icograms/` into `<dir>`: no clone, no `.git`. It
  uses the local `gh` login as it is: measured 2026-12-26, its scopes are
  `gist`, `read:org`, `repo`, `workflow`, and `repo` reads the private
  repository (`gh repo view` answered for it). No new scope.
- `apps/web/scripts/art-check.mjs <dir>` (plain node): validates the
  manifest, checks each sha256, reads each PNG's IHDR or SVG `viewBox`
  against `size`, and refuses when `LLS_COMMERCIAL=1` and a flagged asset
  remains (section 4). Exit 0 with one line naming the assets, or 1 with
  the reason.
- The web image (`deploy/web.Dockerfile`, `cd.yml`): unchanged, built and
  pushed as today with no art. `deploy/nginx.conf` gains
  `location /art/ { try_files $uri =404; }`, so a missing manifest is a
  404 and never the app's `index.html`.
- `deploy/deploy-local.sh`, after the public images are pulled:
  1. `art-fetch.sh` into a `mktemp -d` folder (mode 700, removed by a
     `trap` on every exit), then `art-check.mjs` on it.
  2. `docker --context colima-pilot build --pull=false` with
     `deploy/web-art.Dockerfile` (`ARG BASE`, `FROM ${BASE}`, then
     `COPY . /usr/share/nginx/html/art/`), the temporary folder, which
     holds only `manifest.json` and `icograms/`, as context,
     `--build-arg BASE=ghcr.io/raavioli/lelastslice-web:$sha`, tagged
     `lls-web-art:$sha`. A local tag with no registry name; the script
     never runs `docker push` or tags it for a registry
     (`art-image-local-only`).
  3. `deploy/compose.prod.yaml` takes the web image from
     `${LLS_WEB_IMAGE:-ghcr.io/raavioli/lelastslice-web:${LLS_SHA}}`; the
     script sets `LLS_WEB_IMAGE=lls-web-art:$sha` when step 2 succeeded.
  4. When the fetch or the local build fails it deploys the public image
     and prints `deploy-local: the art could not be added (<reason>); the
     pilot shows the drawn stadium`. When `art-check.mjs` fails (a changed
     byte, a missing flag, a commercial build) it changes nothing and
     exits 1: a guard is a stop, not a fallback.
  5. The smoke step checks `/art/manifest.json` answers 200 when the art
     was added, and 404 when it was not. Bringing back the last good sha
     uses `lls-web-art:<that sha>` when it is still on the Mac, otherwise
     the public image with the same message.
  6. `deploy/deploy-local.test.sh` (stubbed docker) gains: the art added;
     the fetch failing (public image, message); the check failing (exit 1,
     nothing changed); and no `push` among the docker calls in any case.
- Hosted CI: the `web` job and the `images` job, and no other, fetch the
  art. Each has a job env
  `HAS_ART_KEY: ${{ secrets.LLS_ART_DEPLOY_KEY != '' }}` and a second
  `actions/checkout` (same pinned sha as the first) with
  `if: env.HAS_ART_KEY == 'true'`, `repository: raavioli/lelastslice-art`,
  `ref` from `deploy/art.ref` read into a step output,
  `ssh-key: ${{ secrets.LLS_ART_DEPLOY_KEY }}`,
  `persist-credentials: false`, `path: apps/web/.art`. The inputs are
  from the actions/checkout docs (context7, 2026-12-26). That a secret
  cannot be named in `if:` directly, hence the job env, is from GitHub's
  docs as remembered (inference): check it with context7 `/github/docs`
  before writing the step. The `e2e` job never fetches the art, because
  it uploads the Playwright report as an artifact and a trace holds the
  page's files.
- `cd.yml` may fetch only `manifest.json` (`sparse-checkout:
  manifest.json`, `sparse-checkout-cone-mode: false`, inputs from the same
  docs) to run `art-image-check.sh` on the public web image before the
  push.
- `docs/deploy.md` gains: the art is added on the pilot only, by
  `deploy-local.sh`, as a local image; how to see which (the
  `/art/manifest.json` probe); and that internet hosting needs its own art
  step.

## 2. The picture piece

### Loading: at run time, from `/art/`

- `apps/web/src/art/manifest.ts`, pure and browser safe: the types
  (`ArtAsset`, `Anchor`), `parseManifest(json)` that validates every rule
  of section 4 except the bytes, and `placePicture` below.
- `apps/web/src/art/load.ts`: `loadArt(fetch, ms = 800)` gets
  `/art/manifest.json`. A status other than 200, a content type other
  than JSON (a preview or dev server answers an unknown path with
  `index.html`), a parse or validation failure, or no answer within `ms`
  gives `[]` and one `console.info`, `lls-art: no art at /art/; the
  campus keeps its drawn stadium`. Otherwise each asset's `url` is
  `/art/<file>` and the line names the assets. No Vite plugin, no
  virtual module: the bundle is the same with and without the art.
- `main.tsx` awaits `loadArt` before the first render, so the page never
  shows the drawn stadium and then swaps it (`art-before-first-render`);
  the 800 ms cap bounds what the public site, which always answers 404,
  waits. The result sits in a module store that `IsoCampus` reads as the
  default of a new `art` prop.
- Tests never run `main.tsx`, so the store is empty and every existing
  test sees the drawn stadium on every machine (`art-empty-in-tests`);
  the picture path is tested with the art passed in.
- The fixture: `apps/web/src/art/fixture/manifest.json` and
  `stand-in.svg`, a plain 2:1 box drawn by us for this test (a few
  polygons, 200 by 140 units), `licence: own`, `nonCommercial: false`,
  `source: "test fixture drawn for LLS-184"`. Tests that need an Icograms
  entry build one in memory over the fixture file and say so in their
  title. `src/art/fixture/cases.json` lists bad manifests that both
  `parseManifest` and `art-check.mjs` must refuse.

### From an asset to a draw list item (`placePicture`)

Inputs: the asset and the place's `CivicLayout` drawn at z 0 (as
`placePart` does before `raise`). With `B R F L` the anchor points and
`size = [iw, ih]`:

1. `Wpx = R.x - B.x`, `Dpx = B.x - L.x`. The picture is 2:1 on our axes:
   `R.y - B.y = Wpx / 2`, `L.y - B.y = Dpx / 2`, `F = R + L - B`, each
   within 1.5 image units (`picture-is-two-to-one`).
2. `footprint.w / footprint.d = Wpx / Dpx` within 2 in 100, so one scale
   serves both axes (`picture-scaled-uniformly`).
3. Scale: `k = footprint.w / Wpx` iso units per image unit (one world unit
   along x is one iso unit across the screen, `project` in `iso.ts`).
4. The footprint stands centred in the lot: `x0 = box.x + (box.w - w) / 2`,
   `y0 = box.y + (box.d - d) / 2`, z 0.
5. The image: top left `project(x0, y0, 0) - k * B`, size `k * iw` by
   `k * ih`, so the anchor's back corner lands on the footprint's back
   corner (`picture-anchored`).
6. The height of the depth box: `h = max(1, k * B.y / ZS)`, the image's
   top edge above the back corner. Box `{ x: x0, y: y0, z: 0, w, d, h }`.
7. The click and focus area: the screen outline of that box, the hexagon
   `top(x0,y0)`, `top(x1,y0)`, `ground(x1,y0)`, `ground(x1,y1)`,
   `ground(x0,y1)`, `top(x0,y1)`. Never the image rectangle, so a
   transparent corner of the image takes no click
   (`picture-area-is-the-footprint`).

The item: `{ id: '<place>/picture', box, shapes: [image, area], hit:
'<place>', primary: true }`, then raised by `raise` like every place.

### New shape kinds (`drawlist.ts`)

- `{ kind: 'image'; href: string; pts: number[]; size: [number, number] }`
  with `pts` as `[left, top, right, bottom]` in iso units, so `raiseItem`
  in `world.ts` moves it unchanged.
- `{ kind: 'area'; pts: number[] }`, a closed ring that paints nothing and
  takes the pointer.

Every switch over `Shape` takes them; `pnpm typecheck` lists the sites.
Read today: `jitter.ts` (passes both through), `world.ts` `raiseItem`
(pts), `names.ts` `buildingNameSpots` (the image counts as painted extent,
the area does not), `names.ts` `nameMasses` (an item whose id ends
`/picture` is a mass, by its area: rule `names-off-the-picture`),
`hit.ts` `hitTest` (an area counts as filled), `pick.ts` `paints` (an
area paints its inside, an image paints nothing), `pieces/harness.ts`
(counts one element each), `SvgScene.tsx`.

### Rendering (`svg/SvgScene.tsx`)

- An image is `<image href x y width height pointer-events="none">` with
  no `preserveAspectRatio`, `style`, `filter`, `opacity` or `class`. The
  default aspect rule (`xMidYMid meet`) cannot stretch it even if a box
  were wrong (`picture-never-stretched`).
- An area is `<polygon points fill="none" stroke="none"
  pointer-events="fill">`. With `pointer-events: fill` the inside takes
  the pointer whatever the fill (SVG 2; inference until the e2e click
  test passes).
- In a named button the images go to the group drawn right after it, as
  the painted words do (`data-words`), so the button `<g>` holds only the
  area. Its bounding box, which `focusRing.ts` `ringBox` frames, is then
  the footprint hexagon (`picture-outside-the-button`).

### Depth, label and budget

- Depth: one standing box, sorted by `depthSort` like any other. The box
  bounds the footprint and the image's top edge; paint that the export
  puts outside the footprint (a flag past a corner) may sort wrongly
  against a neighbour. The founder's pilot check covers it; nothing is
  cut to fix it.
- Label: unchanged, the place's civic label from `placePart`, its spots
  from `buildingNameSpots` over the picture's extent.
- Far band, `/demo` at 1280 by 800: the drawn stadium is three items
  (pitch, bowl, gate) of about 100 elements with their groups (inference
  from `places.ts`; doc-18 puts the bowl at 88 shapes at 32 segments).
  The picture is 4 elements: the button group, the area, the after group
  and the image. So about 96 fewer with the art, and the same count as
  today without it. Item count: 2 fewer with the art. `CEILING` 3140 in
  `e2e/render-budget.spec.ts`, `FAR_CEILING` 401 and `NEAR_CEILING` 435 in
  `fullcanvas.world.test.ts` do not move. The near band has no ceiling;
  the picture adds nothing there.
- Shadow, per ruling 3: a place drawn by a picture casts nothing on the
  shadow sheet at first (`campusCasters` skips it, rule
  `picture-casts-no-shadow`).

## 3. The fallback rule

- One rule decides: a place is drawn by a picture when the art holds an
  asset whose `place` is its id; otherwise by its `DRAW` function
  (`places.ts` `placePart(c, art)`), rule `art-off-without-files`. The
  layout never depends on the art: the lot, roads, trees and labels are
  the same either way.
- The art reaches the world as `CampusView.art` (`world.ts`), passed by
  `IsoCampus` from its `art` prop, so tests pass `[]` or the fixture.
- Proof of both paths:
  1. Unit: every picture test runs over the fixture, and
     `places.world.test.ts` builds the demo world twice, with `art: []`
     (the drawn `stadium/pitch`, `stadium/bowl`, `stadium/gate`) and with
     the fixture (`stadium/picture` only).
  2. Real art in hosted CI: `src/art/real.test.ts` runs over
     `LLS_ART_DIR` when the `web` job fetched the art, and over the
     fixture otherwise, naming which in its title. It runs `art-check.mjs`
     (checksums), places the real stadium on its real lot (2:1, one scale,
     `picture-fills-its-lot`) and renders the credit link for it in
     jsdom. Unit tests upload nothing.
  3. Browser: `e2e/art.spec.ts` serves the fixture at `/art/` with
     Playwright's `page.route`, so no real art is ever in a browser run
     or its report; every other spec runs the drawn path, since the
     preview answers `/art/manifest.json` with `index.html`.
  4. Pilot: `deploy-local.sh` says which it deployed (section 1).

## 4. The guards, each with its negative control

Each rule line ends `// rule: <name>` (or `# rule:` in shell), and each
control runs with `.github/scripts/rule-control.mjs` and must fail on the
rule's own assertion (`lls-iso-canvas` skill, "How tests check each").

| Rule | Where | Test | Negative control |
| --- | --- | --- | --- |
| `art-checksum` | `art-check.mjs`, the sha256 compare | `check.test.ts`: a copy of the fixture with one byte changed exits 1, naming the file | delete the compare line; the copy passes |
| `art-flag-noncommercial` | `manifest.ts` and `art-check.mjs` | an `icograms-basic` entry without `nonCommercial: true` is refused by both (`cases.json`) | delete the line in either; its case parses |
| `art-commercial-refused` | `art-check.mjs` | `LLS_COMMERCIAL=1` with a flagged entry exits 1 with `commercial build refused: stadium is licensed icograms-basic`; with only `own` entries it passes; `deploy-local.test.sh`: nothing is changed | delete the line |
| `art-source-named` | `manifest.ts` and `art-check.mjs` | an entry with an empty `source` is refused | delete the line |
| `art-png-at-most-800` | `art-check.mjs` | a PNG whose IHDR is wider or taller than 800 is refused | delete the line |
| `art-ignored-by-git` | `deploy/art-guard.sh` | `git check-ignore -q apps/web/.art/manifest.json`; `git ls-files apps/web/.art` is empty; with `.art` present no tracked file has a manifest sha256 | its test plants a tracked copy of the fixture under a temporary index; the guard exits 1 |
| `no-art-in-public-image` | `deploy/art-image-check.sh` (an image, or `--dir`) | fails on an `art/` folder under the served root, a file named as a manifest `file`, or a file with a manifest sha256 | `art-image-check.test.sh`: `--dir` on a folder with the fixture planted fails, without it passes |
| `art-image-local-only` | `deploy/deploy-local.sh` | `deploy-local.test.sh`: no `docker push`, and no tag with a registry host, in any case | its test adds a planted `push` to a copy of the script; the test fails |
| `art-not-in-artifacts` | `deploy/art-workflow-check.sh` (yq over `ci.yml` and `cd.yml`) | only `web` and `images` fetch the art in full; a job that pushes, logs in to a registry or uploads an artifact may name `LLS_ART_DEPLOY_KEY` only in a checkout with `sparse-checkout: manifest.json` whose path is outside every build context | its test runs on a copy whose `e2e` job gains the art checkout, and on one whose `cd.yml` step loses its sparse line; both fail |

Where they run: the unit tests in the CI `web` job and `ci-local`;
`art-guard.sh`, `art-workflow-check.sh` and their tests in the `tooling`
job; `art-image-check.sh --dir apps/web/dist` after the `web` job's
build; `art-image-check.sh` on `lls-web:ci` in the `images` job (the
fixture manifest always, the real one when fetched) and on the public
web image in `cd.yml` before the push; `art-check.mjs` in
`deploy-local.sh`.

## 5. The credit link

- Where: inside the map's stage in `IsoCampus.tsx`, as HTML outside the
  svg, bottom right, over the scene and under the windows. The map is
  drawn behind every window address, so this one place covers every page
  that shows the art. It renders only when the world drew an Icograms
  picture (`World.credits`, the distinct `credit` entries of the
  `licence: icograms-basic` assets drawn), rule `credit-with-the-art`.
  HTML, so it is not in the svg render budget.
- Wording: `Isometric art by <a href="https://icograms.com">Icograms</a>`,
  the name and address from the manifest's `credit`. A plain link in the
  same tab, underlined.
- Style: ink on a `--paper-light` chip, at least 24 by 24 pixels of
  target, body font at the page's small size; a contrast of at least
  4.5 to 1 (axe `color-contrast`).
- Axe: `e2e/art.spec.ts` scans `/demo` through `violationsFor`
  (`e2e/axe.ts`) at 1280 by 800 and 390 by 844 with the routed art and an
  in test Icograms entry over the stand in, so the credit is on the page.
  The existing scans of `accessibility.spec.ts` keep covering the drawn
  path.

## 6. The stadium

- `placeSpecs.ts`: the stadium becomes `w: 20, d: 14`, as doc-18 section 4
  gives it: the footprint of the Library and of a hall, 2.3 times the
  Pizza Center (12 by 10) and 1.3 times the Pool (18 by 12). Its lot does
  not move (`CIVIC_LOTS.stadium`), so it stands at x 68..88, y
  -18.4..-4.4, inside the old 26 by 18.
- The drawn fallback takes doc-18 section 4 whole: towers from 7.0 to 5.2,
  the bowl from 32 segments to 24 (`N` in `stadium()`), the caster's `rx`,
  `ry` and `n` following the bowl. The two lanes then make the same
  change; whichever lands second rebases onto it and drops its copy.
- What moves around it: the freed ground is lawn, so `treeSites` may sow
  trees there (at most `MAX_TREES`); the stadium's name spots; the shadow
  sheet. `fullcanvas.world.test.ts` and `render-budget.spec.ts` are
  measured again and their comments updated with the counts.
- The stadium picture's manifest `footprint` fits inside 20 by 14 and
  touches it on at least one pair of sides within 1 in 100, so the picture
  is as large as the lot allows (`picture-fills-its-lot`).
- Proportion tests in `places.layout.test.ts`: `stadium-in-proportion`
  (no amenity's footprint exceeds `BW` by `BD`, and the stadium is exactly
  that), and with the fixture, the picture's footprint inside its lot.

## 7. Tests first, e2e and the pilot

Write each, run it, see it fail for the right reason, then the code.

1. `src/art/manifest.test.ts`: the fixture parses; refused: every case of
   `cases.json` (a bad sha256 form, an unknown `licence`, a type that does
   not match the extension, an Icograms entry without the flag, an empty
   source, an anchor that is not 2:1, a footprint ratio off by more than
   2 in 100, a footprint larger than its lot).
2. `src/art/check.test.ts` (`// @vitest-environment node`), over
   `art-check.mjs`: the fixture folder passes and names one asset; every
   case of `cases.json` is refused; one changed byte exits 1; a
   commercial run with a flagged entry exits 1 and with `own` only
   passes; a PNG of 801 pixels exits 1.
3. `src/art/load.test.ts`: a 404, an HTML answer, invalid JSON and a
   timeout each give `[]` and the "drawn stadium" line; the fixture
   manifest gives one asset with `url` `/art/<file>`.
4. `src/art/real.test.ts`: section 3, item 2.
5. `src/iso/pieces/picture.test.ts`, through `pieces/harness.ts`: the
   image's width over height equals `size` within 1e-9; the anchor's back
   corner lands on `project(x0, y0, 0)` within 1e-6; the box is the
   footprint centred in the lot; the area is the box's hexagon;
   `hitTest` at the footprint centre gives `stadium` and at the image's
   top left corner gives null; a box in front sorts after the picture in
   `depthSort`; two builds are equal.
6. `places.world.test.ts`: both paths (section 3); far item count 2 lower
   with the fixture; still under `FAR_CEILING` and `NEAR_CEILING`.
   `world.test.ts` "has no interpenetrating boxes" passes on both; the
   shadow sheet has no ring for the picture.
7. `places.iso.test.tsx`: with the fixture, the Stadium button
   (`role=button`, named `Stadium`) holds one polygon and no `image`;
   the `image` sits in the following group with `pointer-events="none"`
   and none of `style`, `filter`, `opacity`, `preserveAspectRatio`;
   Enter on the button picks `stadium`.
8. `IsoCampus.test.tsx`: the credit link (name `Icograms`, href
   `https://icograms.com`) shows with an in memory Icograms entry, not
   with an `own` one and not with none; the map's `data-art`.
9. `view.test.ts` or `names` tests: `nameMasses` holds the picture's
   hexagon; a school name is not settled across it.
10. Shell: `deploy/art-guard.test.sh`, `deploy/art-image-check.test.sh`,
    `deploy/art-workflow-check.test.sh`, the new `deploy-local.test.sh`
    cases.
11. e2e: new `e2e/art.spec.ts` at 1280 by 800 and 390 by 844, reduced
    motion, the fixture routed at `/art/`: `data-art` is `picture`; the
    credit link is visible and `elementFromPoint` at its centre is the
    link; one `image` in the map; a click at the footprint centre opens
    the Stadium window; a click inside the image rectangle but outside
    the hexagon does not; Tab reaches the Stadium button and the focus
    mark's box is within 4 pixels of the hexagon's bounding box; axe
    (section 5). Without the route: `data-art` is `drawn`, no credit
    link, no `image`. `render-budget.spec.ts` asserts `data-art` is
    `drawn` and keeps its ceiling. `polish.spec.ts` passes without edits.
12. `ci-local`: runs the unit tests with `LLS_ART_DIR` when Claude has
    fetched the art with `art-fetch.sh apps/web/.art`, and says which path
    it proved.

What the founder checks on the pilot (127.0.0.1:8181, after
`deploy-local.sh` at the merged commit, whose output says the art was
added):

1. The stadium on `/demo` and on the live campus: does the Icograms
   picture sit well beside the drawn places, at the first frame and two
   wheel steps in, on a laptop and on a phone width.
2. The credit line, bottom right, reads "Isometric art by Icograms" and
   the link opens icograms.com.
3. A click and a Tab on the stadium open the Stadium window, and the
   focus ring sits around the stadium, not around empty corners.
4. Whether the stadium wants a campus shadow after all (ruling 3).
5. The verdict that decides LLS-182: Icograms for course buildings, or
   drawn art only.

## 8. Founder rulings on the open questions

The founder ruled on all three on 2026-12-26: the first against the
recommendation, the other two as recommended.

1. No private image. Measured 2026-12-26, the public
   `ghcr.io/raavioli/lelastslice-web` answers an anonymous tag list, so
   it stays free of art, and nothing holding the art is ever pushed to a
   registry or uploaded as an artifact. The pilot's deploy adds the art
   on this Mac as a local only image built from the pulled public image,
   fetched with the local `gh` login at the commit in `deploy/art.ref`;
   if that fails it deploys the public image and says so. Hosted CI uses
   `LLS_ART_DEPLOY_KEY` only to fetch the art for the tests of the art
   path, and `no-art-in-public-image` and `art-not-in-artifacts` prove it.
   The page therefore loads the art at run time (section 2).
2. SVG wherever the designer offers it, PNG only where it does not: the
   near band zooms to 400 pixels for each iso unit, and an 800 pixel PNG
   across a 34 iso unit stadium is sharp only to about 23.
3. No campus shadow for a picture at first (`picture-casts-no-shadow`);
   one line brings the footprint shadow back if the pilot calls for it.
