---
id: decision-54
title: >-
  Icograms isometric art: whether the campus uses it, given a public repository
  and the Basic licence
date: '2026-12-26T17:02:48Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Founder, 2026-12-26, passing on a note from the Pagodux control room: Pagodux adopts Icograms (icograms.com) isometric graphics now on the free Basic licence, buys a paid plan on going commercial, and recorded that as its decision-89; each repo records its own decision before building on it. Icograms is a 2:1 isometric library in 34 categories with no API; exports come out of its online designer, and saving needs a signed in account.

Read on 2026-12-26 by the platform session (session 9ec9d6de), quoted from icograms.com/license-agreement-basic, last updated December 23, 2019:

1. "The Media can be used by You for any number of personal and/or non-commercial projects", and under the uses it does not permit: "The Media may not be used in commercial project".
2. "You must put backlink with credits to icograms.com", and "Icograms copyright, logo and credits may not be removed, if exist".
3. "The Media may not be modified in shape and/or color".
4. "The Media may not be sold, sublicensed, rented or transferred", and "All of the Stock Icons and Icograms Templates remain the property of Icograms." The page says nothing about public repositories.

The pricing page lists under Basic "Commercial use of Exported Icograms Design", "Requires attribution", "Export as PNG, JPG (max 800px)" and "Export as SVG", which contradicts point 1. Pro is 14 USD a month billed yearly or 19 monthly; Expert 24 or 34; both list "Commercial use of Exported Icograms Design, not limited to subscription period". The paid licence text was not read.

What differs here from Pagodux:

1. This repository, raavioli/lelastslice, is PUBLIC (measured with gh on 2026-12-26). Any committed export can be downloaded by anyone, which Pagodux's own guard avoids by keeping the files private; whether that counts as a transfer is inference, not settled by the licence text.
2. Le Last Slice is preparing an investor pitch. Whether a product built to raise money is a commercial project under point 1 is a legal reading, not measured.
3. The campus is drawn in code: one palette, a hue per school, three shades per block, a dark theme, a depth sort and click areas per piece (lls-iso-canvas skill, doc-17, doc-18). Point 3 forbids recolouring, so Icograms art cannot take a school's hue or the dark theme, and one picture must serve both themes.
4. Exports are made by hand by a signed in person, at most 800 px for PNG on Basic.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling, 2026-12-26: use Icograms on the Basic licence now, as a non-commercial project, because nobody is charged; buy the paid licence on the way to market and make the art our own then. Founder ruling, same day, on the scope: a stadium proof first. One ticket sets up a private file store outside this public repository, the placing of a picture on the campus grid and the licence guards (a credit link, a checksum per file, a non-commercial flag, a refusal of a commercial build), and swaps the stadium for an Icograms picture; the founder judges the mixed look on the pilot before any course building uses Icograms. Each picture is exported by the founder, signed in; there is no API.

Founder ruling, 2026-12-26, on the commercial use question for the investor demo: Icograms art is shown with the credit link to icograms.com, and the founder writes to Icograms to say the product charges nobody yet, is raising its first round, and will take a paid plan, and perhaps custom made art, when it starts charging. The art still comes only through the designer export.

The options as first put to the founder:

A. Recommended: the campus keeps its own art drawn in code (LLS-182 as specced in doc-18); Icograms is browsed for reference only, never copied, and nothing from it is committed. Gives up: the speed and breadth of a ready library.
B. Icograms on Basic, as Pagodux does: exports kept out of this public repository in a private asset store fetched at build time, every page that shows the art carries a credit link to icograms.com, no recolouring, and the three Pagodux guards (checksum per export, a non-commercial flag in the asset manifest, a build check that refuses a commercial build while a flagged asset remains). Gives up: per school colour and dark theme fit, and it carries the commercial use question while the pitch runs.
C. Buy Pro now (14 USD a month billed yearly), after reading its licence text, with the files still kept out of the public repository. Removes the attribution and commercial questions; still no recolouring until that licence is read.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
<!-- SECTION:CONSEQUENCES:END -->
