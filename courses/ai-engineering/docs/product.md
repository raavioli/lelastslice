# Product

Related pages: [Catalog](outline.md), [Curriculum design](curriculum-design.md),
[Coverage map](coverage.md), [MATH 101 design](math-101.md), [Show
guide](show-guide.md), [First structure review](structure-review.md), [Essential
Maths outline](../../essential-maths/docs/outline.md), [Story
bible](../../essential-maths/docs/story-bible.md),
[decision-18](../../../backlog/decisions/decision-18%20-%20The-AI-Engineering-course-is-designed-again-from-scratch-with-maths-in-both-courses.md).

The AI Engineering Course, told through the Le Last Slice pizzeria. Shape
reference for the website: fanout.sh (roadmap, curriculum sidebar, lesson
pages, progress). Only the shape is borrowed, never its content.

## Three formats, one source

Every episode has one ticket of verified facts. Three formats are built
from it, and none may state a fact the ticket does not hold.

| Format | What it is | Where it lives |
| --- | --- | --- |
| Course | the full lesson: the story, notes, worked example, practice check | the episode page |
| Cheat sheet | the episode on one screen: the kitchen picture, the mechanism, the formula and code, the catch | its own web page; prints to one page |
| Flash cards | a recall deck: what, why, in what order, spot the mistake | interactive on the web (flip, mark known, review again); prints as cards |

Built for the web first: every format is an HTML page that works on a
phone and a laptop, and a PDF is only the printed form of that page. A
learner takes the course once, keeps the cheat sheet, and reviews with the
cards.

## The course

- `course/course.json`: 20 seasons (Modules 0 to 19) and 185 episodes (184
  lessons plus the pilot), built from the ai-engineering-course README by
  `course/parse-course.mjs`. Each episode carries its Outcome School article.
- `course/math.json`: the Math Kitchen, a lean prequel of 28 episodes. Each
  lists the course episodes that need it, so a learner can start Season 1
  and take a math episode when one asks for it.
- Story reference: `docs/show-guide.md`.

## The website

1. **Roadmap:** the seasons as numbered chapters, each listing its
   episodes, with a "next on your path" marker. The Math Kitchen sits
   beside it as an optional path.
2. **Curriculum sidebar:** every season with its episode count; done
   episodes ticked.
3. **Episode page,** top to bottom:
   - title (the incident) and a one line summary;
   - the story as swipeable scenes drawn in HTML, full screen on a phone;
   - lesson notes: the mechanism, a worked example with real numbers, the
     formula beside the code;
   - "Needs" links to Math Kitchen episodes;
   - a short practice check;
   - the flash cards, interactive;
   - links to the episode's cheat sheet page, print versions and sources.
4. **Progress:** saved in the browser; no accounts yet.
5. **Look:** the Le Last Slice hand drawn kit (`brand/`), not a copy of the
   reference site's minimal style.

## Every episode

The same six beats, in the story and in the notes:

1. Cold open: the incident, in plain words. The title names it.
2. The trick: the concept as a kitchen move.
3. What this really is: the mechanism, one real step per scene.
4. Formula beside code.
5. The catch: where the trick fails or what it costs.
6. Next: the next episode's line.

## Later, not now

Video lessons, accounts, payments, and the X thread cut of each episode.
