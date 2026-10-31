# Design

Status: current as of 2026-10-29. Claude drafts and reviews; everything else is
local scripts.

## Goal

Turn a tough technical concept into a pizza analogy cheat sheet that is
accurate, funny and easy to remember, then cut it into posts. Pizza is the base
analogy (`docs/pizza-world.md`). A concept may switch analogy when pizza stops
fitting; record the switch in `docs/analogy-map.md`.

## Flow

ticket -> draft -> review -> render -> thread -> post. One command runs
the middle steps: `./engine/run-sheet.sh <slug>`.

1. Ticket: `concepts/<track>/<slug>/ticket.json`, where the track folder is
   `t<N>-<name>` for a catalog track (`docs/ml-catalog.md`) or `devtools`; the
   scripts take the slug alone and find its folder (`engine/concept-dir.sh`).
   The concept, verified facts, and for story sheets `techFacts` and a
   `lifecycle`, each with its primary source URL and a verbatim quote. Optional
   `notes` are binding on the drafter and the reviewer. `style: "gallery"`
   selects the gallery format; anything else is a story.
   A lifecycle transition or command chip may be a shell command, a code call
   (`loss.backward()`) or a formula (its second token has no letter or digit,
   as in `w = w - lr * grad`). Code calls and formulas must be copied exactly
   from the ticket. A shell command is one command, never chained, piped or
   redirected; it must share its leading words with a ticket shell command and
   use only flags the ticket gives (`--flag=value` counts as `--flag`).
   `engine/tickets/verify-quotes.mjs` loads each source in Chromium and
   asserts every quote is in the visible text of its main content, and that
   it never starts or ends inside a word, identifier, URL or number. Nav, the
   page header, footer, asides, hidden text, math markup and `[1]` citation
   markers are excluded, so a formula is never quoted: quote the prose around
   it. A quote needs at least 4 words and must start with a letter, digit,
   quote mark or (; a page with under 200 characters of text, or a PDF,
   counts as unavailable. Typographic quotes, dashes, ligatures and
   whitespace are normalised; a superscript reads as `^3` and a subscript as
   `_2` (`10^-3`, `H_2O`). Limits: it guards against misquoted and invented
   quotes from honest sources, not pages built to fool it; text drawn in its
   background colour, or hidden by a trick it does not list, still counts;
   text inside an iframe never counts. A `<math>` element styled invisible
   still counts, and the Wikipedia wrapper exemption (a hidden
   `mwe-math-mathml-*` box inside a visible `mwe-math-element`) trusts the
   page's own class names.
   Source rule (ML tracks `t<N>-*` only): a fact or techFact must cite,
   with a quote, the concept's 100 days article listed in
   `engine/world/course-sources.json` (regenerate with
   `engine/tickets/course-sources.mjs`), and one must cite a primary source
   (Wikipedia, library docs, arxiv); else preflight exits 4.
   Prose rule: no hyphen joining two words in ticket prose (fact, notes,
   pizza, says, meaning); a hyphenated compound fails with exit 9. Never
   applied to quote, command, code, url, tex or ids.
   Optional `terms`: hyphenated NAMES (scikit-learn, B-tree, rev-parse),
   exempt from the prose rule in the ticket and its sheet. Each must be in
   a quote of the ticket verbatim, case sensitive (else exit 9). Terms are
   for names, not compounds like real-valued; reviewers reject those (no
   mechanical check). The drafter prompt lists the allowed terms.
   Optional `formulas` (story only, at most 2): each is `{ tex, says, url,
   quote, code?, symbols }`, with `symbols` 1 to 6 of `{ tex, meaning, pizza,
   quote, code? }`. `says`, `meaning` and `pizza` are ASCII prose. The
   formula quote and every symbol quote are checked like any quote, on the
   formula's `url`. The checker also reads every TeX annotation
   (`application/x-tex`) in the main content of the loaded page (the same
   root the quote text uses, so a formula in a nav, header, footer or aside
   does not count), strips one outer `{\displaystyle ...}` wrapper and
   compares TeX tokens (a control word, a control symbol, or one character;
   whitespace only separates them): the formula `tex` must equal one
   annotation (a page with none fails), and each symbol `tex` must be a
   contiguous run of the formula's tokens, so `\in` is not part of `\int`
   and `\pi r` is not `\pir`. `code`, when given, must equal a `techFacts`
   or lifecycle `command` of the same ticket byte for byte; a symbol `code`
   must be a whole identifier or expression of the formula `code` (`lr`
   passes in `w = w - lr * grad`, `l` does not) and is allowed only with it.
   Failures exit 9 with the quote failures and
   are counted in `checked`. Code: `engine/tickets/formulas.mjs`.
   Preflight (`engine/tickets/preflight.mjs`, free, no Claude call, no
   sheet): `run-sheet.sh` runs it before any draft and stops on a failure
   (`PREFLIGHT=0` skips it; `--from-sheet` never runs it). Stages: the quote
   and formula check above (exit 9); ticket shape (a lifecycle of 3 to 8
   transitions over 3 to 6 states, facts and techFacts, ASCII notes; a
   missing "Cast mapping" note is only a warning) and command limits (a
   techFacts command or formula `code` at most 47 characters, a lifecycle
   command at most 49, each on one line with no comment; the drafter
   prompts say under 48 and under 50) (exit
   4); the math slide (exit 6): every formula goes through the same KaTeX
   and fit code as the thread, side by side then stacked, on a stub sheet
   built from `draft/example-story.json`, so a formula that cannot fit
   fails before a paid draft. Prop label length cannot be checked from a
   ticket (labels are drafted), so that stage is skipped and says so. The
   readable list comes first and one JSON summary line is last on stdout.
2. Draft: `engine/draft/`. The `claude` CLI in print mode, with a JSON schema,
   no tools and a budget cap (model and caps in `engine/config.json`). The reply
   is checked in code (schema, `world.json` enums, caption and tech rules, facts
   against the ticket); failures go back to Claude as feedback. The draft is
   written to `scratch/<slug>/sheet.next.json`. A passing draft replaces
   `scratch/<slug>/sheet.json`; a failing one is kept as
   `scratch/<slug>/sheet.failed.json` and the last passing `sheet.json` is not
   touched (as `cards.failed.json` does for cards).
3. Review: `engine/review/review.mjs`. A second Claude call gets only the ticket
   facts and the draft JSON, never the image. It returns issues, missing facts
   and four 1 to 5 scores. A failing review triggers a whole sheet redraft, then
   JSON pointer patches. Scores are advisory while `review.storyScoresBlock` is
   false.
4. Render: `engine/render/`. The draft JSON becomes HTML (scene templates
   and props from the shared pizza world, rough.js drawing, local fonts) and
   Chromium (Playwright) lays it out and screenshots it. The renderer fails
   the run on overflow, labels under the readable size, scenes that fill too
   little of their panel, or cut off text. This full page PNG is an internal
   intermediate in `scratch/<slug>/`; it is not shipped.
5. Thread (the deliverable, always written): with `THREAD=1`, which
   `run-sheet.sh` sets, the renderers write one
   4:5 slide per beat (story) or panel (gallery) for an X thread, each exactly
   2160 x 2700 px: a cover (title, hook, cast), one slide per beat or panel
   (a story with an `intro` splits the cover in two, see below), the
   lifecycle (story) or the choose strip (gallery), and a closing slide
   with remember, tip, warning and practice. Why 4:5: X shows a single image
   uncropped only between 2:1 and 3:4, and 4:5 fills a phone screen, so each
   post is one beat; the full one pager stays whole as the last reply.
   Story intro: a story sheet may carry an optional `intro` (2 or 3
   sentences, 120 to 360 characters, ASCII), a movie opening in the pizza
   world: the setting (the kitchen and who is there), what goes wrong or is
   at stake, and what the reader will learn, with no technical claim beyond
   the ticket. When it is present, slide 1 is the title, the hook and the
   intro (no cast), slide 2 is "Meet the cast", then the beats, the math
   slides, the lifecycle and the closing slide: one more slide than the same
   sheet without an intro. Alt text: slide 1 is title, hook and intro; slide
   2 starts "Cast:" and lists each cast line. Without an `intro` the thread
   is exactly as before, so every approved sheet stays valid. The intro
   shows only in the thread, not on the one page PNG. The drafter must write
   one for a new draft (a missing intro, one outside the length, sentence
   count or ASCII limits, goes back as feedback), and the reviewer flags an
   intro that invents a technical claim or contradicts a beat as an issue
   on a beat named "intro". All thread checks apply to both slides.
   Prose rule: a hyphenated compound ("double-counted") in any prose field
   of a new draft goes back as feedback naming the field and the word.
   Exempt: backticks, commands, flags, file names and world ids.
   Fix a drafted sheet without a full redraft:
   `node engine/review/fix-prose.mjs <slug>` patches only the
   offending fields (patch budget), then re-renders.
   Method: lay the sheet out a second time in one narrow portrait column
   (the renderer's own layout code at about the width of one beat), so wide
   blocks reflow taller instead of shrinking. Each slide is then composed in
   that same live page: the block elements are moved onto a 2160 x 2700
   paper canvas and scaled with a CSS transform, with a header (sheet
   title), a rule, and a footer holding the credit, the Le Last Slice icon
   (the pizza slice from `brand/avatar.svg`, 120 px tall) and the stamp
   `@LeLastSlice n/N`, so none of them covers content. The frame values are
   exported as `FRAME` and `frameHtml` from `engine/render/thread-lib.mjs`.
   The page is screenshotted to the PNG (vector crisp, no upscaling) and
   printed to one PDF page, so `thread.pdf` has vector, selectable text.
   Beats and panels get the narrowest width that keeps
   their scene labels and shapes readable; the text strips and the cover get
   their own, narrower widths, and the first width set that passes wins.
   Checks (exit 6, stage `thread`): every block sits in exactly one slide;
   every slide is 2160 x 2700 (PNG header read back); no block is scaled
   below 30 / 13 = 2.31 canvas px per CSS px, so the smallest text (13 CSS
   px) stays at least 30 px tall (15 px on a 1080 px phone render); every
   slide's content box covers at least 55 percent of the canvas between
   header and footer. A group of blocks under the floor is split over more
   slides. Controls: `THREAD_SHRINK_TEST=1` forces a too small scale and
   `THREAD_MIN_COVER=0.99` an impossible coverage. Alt text per slide, built
   from `sheet.json`, is written to `sheet-thread.json` as `[{file, alt}]`.
   X allows 1000 characters; an alt over the limit fails the stage (it is
   never clipped). Each sentence ends in one terminal mark and list items
   are joined with semicolons. The icon must be on every slide and clear of
   the content box (checked from the composed page; exit 6, stage `thread`).
   A ticket with `formulas` adds one slide per formula, titled "The math",
   after the last beat and before the lifecycle, in the same frame and under
   the same checks. It shows the formula typeset by KaTeX (server side,
   display mode; the page links `katex.min.css` and its fonts by file path,
   no client script) beside the formula's code when it has one (a code chip
   without the `$` of a shell command), the `says` line, then one legend row
   per symbol: the symbol (KaTeX inline), its code name or `=`, the meaning
   and the pizza element. Its alt text is `The math: <says> Symbols:
   <meaning (pizza)>; ...`. A tex KaTeX cannot typeset, or a formula wider
   than its column at 22 px, fails the run (exit 4 stage `math`, exit 6
   stage `thread`). Gallery sheets ignore formulas. A ticket without
   `formulas` renders exactly as before.
   `thread.pdf` is the slides as one 432 x 540 pt (4:5) page each, title
   metadata the sheet title. `run-sheet.sh` ships only `thread/NN.png`,
   `thread/alt.json`, `thread.pdf`, `sheet.json` and `run.log`. Code:
   `engine/render/thread-lib.mjs`.
6. Bundle (optional): `engine/render/bundle-pdf.mjs` merges `thread.pdf` files
   (each page keeps its size), with an optional `--title` cover, for a track
   bundle.
7. Post: written by hand into `concepts/<track>/<slug>/post/post.md`; the images
   are `thread/01.png` onward, with `thread/alt.json` as their alt text.

## Formats

| Format | Shape | Schema |
| --- | --- | --- |
| story | One story in 4 or 5 beats (setup, disaster, fix, rules, payoff), a lifecycle strip of HTML rows, a remember line, tip, warning, practice | `engine/schemas/story-schema.json` |
| gallery | Six panels comparing patterns side by side, one thread across them (ticket `thread`), each with a Graphviz shape, plus a choose strip; topic rules come from the ticket | `engine/schemas/gallery-schema.json` |

## Shared pieces

- World: `engine/world/world.json` is one pizza world for every sheet (cast,
  places, props, scene templates). The schema bakes its ids in as enums, so the
  drafter cannot invent entities.
- Shapes: `engine/render/shapes.mjs` turns gallery nodes into Graphviz SVG
  (`dot`, installed at `/opt/homebrew/bin/dot`) and checks node overlaps.
  Generic kinds: `flow` (exactly 3 steps left to right), `fan` (1 source, 3 to 7
  branches), `loop` (3 to 5 steps in a cycle), `stack` (3 to 6 layers top to
  bottom), `pair` (2 groups with 2 to 4 items in total). Data warehouse kinds:
  star, snowflake, galaxy (2 to 3 facts, 4 to 5 dims), grid, vault, wide. Role
  counts live in `engine/render/gallery-lib.mjs` (`NEEDS`).
- Label limits: `engine/render/shape-limits.json` records the measured
  longest label per kind and exact node count combination. The limits
  apply to the generic kinds (flow, fan, loop, stack, pair); data
  warehouse kinds rely on the render gate. Any combination below 6 chars
  is rejected for every kind. Regenerate it with
  `node tools/measure-shapes.mjs` (from `engine/`) after any layout change.
- Gallery ticket fields: `thread` (required, one line, e.g. "six ways to file
  its orders"), `patterns[].kind` (optional, enforced), `mustMention` (`panel`,
  `anyOf`, `where`, `why`) and `mustNotMatch` (`regex`, `why`): topic checks
  that used to be hardcoded for data warehouses.
- Fonts: `engine/fonts/` (Patrick Hand, Kalam, Caveat, Permanent Marker), loaded
  by file path.
- Brand: `brand/` holds the Le Last Slice kit; the sheet footer carries the
  handle.
- Catalog: `CATALOG.md` lists every concept with its format and status.

## Cards

A printable flash card set per concept, drafted after the sheet is approved.
`engine/cards/run-cards.sh <slug>` runs `draft-cards.mjs` then the review.
It refuses to start unless the sheet and the ticket are in HEAD (approved
means the founder committed them; staged is not enough), and it reads both
from HEAD, so a working tree edit never reaches the drafter. Every exit path,
tool errors included, keeps the token and cost totals (a thrown call's cost
is read from `err.usage`, set by `claudeCall`) in `report.json` and the last
parsed card set in `cards.failed.json`, and appends the cost line to
`scratch/results.jsonl`. A reviewer that cites an id outside the set gets one
retry and is never treated as a redraft request.

- Input: the ticket (facts, techFacts, lifecycle, notes) and the sheet (cast
  and story, used only for the optional pizza `cue`).
- Format: `engine/schemas/cards-schema.json`, 8 to 16 cards of kind recall,
  why, order or spot. Each card cites facts as `facts[N]`, `techFacts[N]` or
  `lifecycle.transitions[N]`, counted from 0.
- Mechanical checks are exact; notes and paraphrase are the reviewer's job.
  Hard code checks, failures go back to Claude
  (`cards.maxMechanicalAttempts`): schema, lengths, ASCII, every fact ref
  exists, no duplicate fronts, every kind present, at most 3 refs per card, at
  least 60 percent of ticket `facts[]` cited by cards within that cap.
- Grounding: each number and code token on a back must appear in the text of
  the facts that card cites (fact, quote, command), ignoring spacing. Numbers
  are compared as values: number words, ordinals and percent words become
  digits on both sides ("twenty-five percent" is 25, "1st" is "first"), and a
  version such as 2.15.0 is one token. Number words on a back count only
  before a quantity noun ("ten steps"). Parentheses are not code.
- Other hard rules: the plus form of a minus update formula (excused only
  when its own clause, split at commas, semicolons, colons and "unlike",
  "whereas", "but", calls it ascent, wrong, climbs or maximizes without a
  negation, or the back starts with "False."), and the ticket's optional
  `cardForbidden` regexes, which the author writes precisely. An invalid regex
  stops the run with exit 2 before any Claude call.
- Advisory only: phrases after "Never claim" or "Do not claim" in the notes.
  A hit never fails a card; `reviewCards` adds it to the reviewer prompt as
  "check cN against note N" on every review round, including after a
  redraft. Tests capture the prompt to prove the wiring.
- Review (`review-cards.mjs`): a second Claude call sees only the numbered
  facts with quotes, the notes and the cards. It flags a back its facts do not
  support, an irrelevant citation, an ambiguous front, a spot claim that
  contradicts no fact, and any paraphrase of a forbidden claim. Any error
  fails the set; only the failing cards are redrafted, a reply with a stray
  id or changed kind is rejected, and every other card stays byte identical
  (`cards.maxRounds`).
- Output: `concepts/<track>/<slug>/cards/cards.json`, `cards.pdf` and `run.log`
  (attempts, rounds, tokens, cost), written together only when the review and
  the PDF render both pass; the PNG pages stay in scratch.

## Cards PDF

A flash card add-on per concept, drawn from a cards file
(`{ concept, slug, cards: [{ id, kind, front, cue, back, facts }] }`, 8 to
16 cards, kinds recall, why, order, spot). `engine/cards/render-cards.mjs`
renders it with Chromium and writes one PDF plus one PNG per page.

- Format: the X thread slide frame, so it fits any screen and stays sparse.
  Canvas 2160 x 2700 px (4:5), printed at 432 x 540 pt with vector text.
  Header, rule, `@LeLastSlice n/N` stamp and the slice icon from
  `brand/avatar.svg` on every page, including the cover. The renderer imports
  `FRAME` and `frameHtml` from `engine/render/thread-lib.mjs`, so cards and
  thread slides share one frame; a drift test compares their boxes. The
  Twemoji credit line is left out, because the cards use no Twemoji.
- Pages: cover, then for each card a question page (kind badge, n of N, the
  front large, the cue in red italic) and an answer page (the back, small fact
  refs). Page count is 1 + 2 x cards.
- Checks (exit 6, stage `cards`): no text overflow, no text under 30 px at
  2160 px width, exact 4:5 page size, page count, fonts embedded, every
  front and back found by `pdftotext` on its own page, icon on every page and
  clear of content, the icon inked on the PDF raster of every page (with an
  empty box as control), and the PNG of each page equal to the PDF raster of
  that page within a measured pixel difference. `CARDS_OVERFLOW_TEST=1`,
  `CARDS_PDF_NO_ICON=1` and `CARDS_PNGPDF_TEST=1` each force one check to
  fail so a control can prove it. Input minimums: front and back 12
  characters, cue 8.
- Tests: `engine/tests/cards-pdf-test.mjs` (free, offline) with the fixture
  `engine/tests/fixtures/cards-fixture.json`.

## Rules that do not bend

- Claude never writes sheet content by hand; the pipeline does. Claude writes
  the ticket, runs the command, reads the run log and fixes failures.
- No local LLMs and no image models. Rendering is local and free; Claude calls
  are the only cost and are recorded per sheet in
  `concepts/<track>/<slug>/run.log`.
- Intermediate files go to `scratch/<slug>/`, which is gitignored. A concept
  folder is only written when the draft passes.

## Checks

`node engine/tests/controls.mjs` runs negative controls (each must fail the way
it should), including live Claude reviews of planted defects. `node
engine/tests/shapes-test.mjs` checks gallery shape layouts. `node
engine/tests/preflight-test.mjs` checks preflight on every committed ticket and
on planted defects, and the run-sheet guards (no Claude call after a failed
preflight, a failed draft keeps `sheet.json`).
