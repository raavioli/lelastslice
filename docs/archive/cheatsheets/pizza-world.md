# The pizza world

One persistent world shared by every story sheet. The machine readable copy is
`engine/world/world.json`; this page is the human reading of it. The drafting model
picks from this world and never invents a character, a place or a prop: the
story schema bakes the entity ids in as enums, and `storyErrors` in
`engine/render/story-lib.mjs` rejects anything outside the list.

Seeded from the gold standard brief (one kitchen, the recipe book is git, the
ticket rail is the task board, a station per cook, an expeditor at the pass,
one wood oven, a porter with a trolley, franchise locations) and extended for
general systems topics: delivery, inventory, the health inspector, rush hour,
suppliers, the camera.

## How a sheet uses it

A sheet is ONE story: a title, a one line hook, a cast list (world entities
mapped to the real terms of this concept), four to six beats in story order
(setup, disaster, fix, rules, payoff), one mnemonic line, a tip, a warning and
a practice task. Every beat has a scene (a template id plus labelled props), a
caption of at most twelve words, a required gag, a "what this really is" chip
and an optional single command chip.

The rule from the brief holds throughout: every joke sits next to its
grounding, so the reader always leaves with the real mechanism.

## Cast

| Id | Name | Usually maps to | Prop | Gag |
| --- | --- | --- | --- | --- |
| sal | Sal the cook | the developer, or one single process | cook | Swaps aprons per order and swears the stash drawer is haunted. |
| gino | Gino the owner | the maintainer, the one who merges or releases | owner | Nothing reaches the display window without his nod. Nothing. |
| robot | Robot cook | an AI coding agent, or any worker that forks cheaply | robot-cook | Tireless, literal minded, and will season your dough mid fold. |
| porter | The Porter | setup and teardown tooling | porter | Silent, judgmental, extremely efficient. Judges you with a trolley. |
| expeditor | The Expeditor | CI and pre commit checks, fail closed | expeditor | Sends plates back without discussion. Has never discussed anything. |
| head-chef | The Head Chef | code review, or the frontier model | head-chef | Tastes everything, says little, remembers all of it. |
| manager | The Shift Manager | a dispatcher, scheduler or model router | manager | Hands each ticket to the cheapest cook who can actually cook it. |
| junior | Junior cook | a small fast model or cheap worker | junior-cook | Chops onions at speed. Do not ask for a recipe. |
| inspector | The Health Inspector | audit, compliance, traceability | inspector | Wants to know which flour batch went into which pizza. Always. |
| customer | The Customer | the end user or client | customer | Never sees the kitchen. Only ever sees the box. |
| driver | The Delivery Driver | the network, request transport, a CDN edge | scooter | Fast, cheerful, and potholes exist. |
| frazzled | The frazzled cook | one process trying to do everything at once | frazzled-cook | Three aprons on, one order remembered, zero onions found. |
| nonna | Nonna | Gino's grandmother, who changes the recipe one pinch at a time | nonna | Changes the recipe one pinch at a time and remembers which way she pinched last. |
| cashier | Carla the cashier | the cashier at the till, who types any order as menu codes | cashier | Free text in, numbered menu items out. Odd words get split into known pieces. |
| saucier | Rosa the saucier | the sauce cook with a spoon in every pot | saucier | A spoon in every pot, and she ladles most from the pots whose labels answer her question. |
| waiter | Vito the waiter | the waiter who has watched a thousand tables choose between two pizzas | waiter | Guesses the tip before the plate lands. |
| fortune-teller | Madame Zola | the fortune teller who reads a half made pizza | fortune-teller | Reads a half made pizza and announces the final tip. |
| food-truck | Piccolo the food truck | a small food truck with the same menu as the kitchen | food-truck | Same menu, a tenth of the kitchen, parks anywhere. |

## Places

| Id | Name | Usually maps to | Prop | Gag |
| --- | --- | --- | --- | --- |
| kitchen | The kitchen | the repository, or the whole system | counter | One kitchen. One fridge. Everything else is furniture. |
| fridge | The fridge | the .git directory, an object store, the database | fridge | Holds every ingredient the shop ever had, in every state it was ever in. |
| recipe-book | The recipe book | commit history, the source of truth, the spec | recipe-book | If it is not in the book, it is not on the menu. |
| ticket-rail | The ticket rail | the task board, a queue, the backlog | ticket-rail | Lose the rail and you lose no recipes. It is a projection. |
| counter | The counter | the working directory, a checkout | counter | Where the flour actually lands. |
| station | A prep station | a worktree, an isolated environment, a container | station | A second counter bolted into the same kitchen, plumbed to the one fridge. |
| stash-drawer | The stash drawer | git stash, temp storage, a local cache | stash-drawer | Haunted. Once returned onions nobody remembers chopping. |
| oven | The wood oven | a shared staging environment, a serialized resource, a lock | oven | One oven, sign up sheet on the door. Pretending otherwise burns pizzas. |
| pass | The pass | the pull request, the merge gate, the review ceremony | pass | Where food legally leaves the kitchen. |
| display-window | The display window | the main branch, production, the release | display-window | Only Gino puts a dish here. |
| pantry | The pantry | the dependency store, a package registry | pantry | Every new supplier gets registered before a crumb touches a dish. |
| franchise | A franchise branch | a separate repo, team, region or replica | franchise-sign | Same franchise book, local variations allowed. |
| back-door | The back door | a shortcut that skips review | door-locked | Gino keeps it locked. The Porter pretends not to mind. |
| walk-in | The walk in freezer | off limits paths, protected data | freezer | Off limits by default. Abandoned stations pile up next to it. |

## Props

| Id | Name | Usually maps to | Prop | Gag |
| --- | --- | --- | --- | --- |
| ticket | A paper ticket | a task, a request, a lightweight pointer | ticket | Scribbled, thirty seconds to reconcile, never a ruined pizza. |
| apron | An apron | a branch | apron | Sal owns nine. He is wearing three. |
| pizza | A pizza | the build, the artifact, the response | pizza | The thing the customer actually wanted. |
| pizza-box | A pizza box | a package, a container image, a release bundle | pizza-box | Sealed and labelled: the same inside at every address. |
| bell | The bell | a trigger, an event, opening a pull request | bell | Ring it and step away from the plate. |
| timer | A kitchen timer | a timeout, a TTL, a lease that expires | timer | If the cook collapses, the timer gives the ingredient back. |
| wall-chart | The wall chart | a status dashboard, a list command | wall-chart | A glance replaces a walk through the kitchen. |
| flour-explosion | A flour explosion | a conflict, a data race, clobbered shared state | flour-explosion | Not a metaphor. |
| camera | The kitchen camera | an append only log, telemetry, the audit trail | camera | Records everything, judges nothing, teaches later. |
| ingredient-bin | An ingredient bin | a declared scope: files, tables or permissions one task may touch | bin | The ticket says exactly which bins. The freezer is not a bin. |
| menu-board | The menu board | the public API, the contract | menu-board | If it is not on the board, the customer cannot order it. |
| rush | Rush hour | a load spike, a traffic burst, backpressure | crowd | Six tickets land at once and the rail bends. |
| supplier-truck | The supplier truck | an external dependency, an upstream | truck | Generic on the recipe, branded at the door. |
| trolley | The trolley | a provisioning step | trolley | Arrives warm. Leaves without a word. |
| sign | A wall sign | a house rule, a config value, a convention | sign | Written after the incident. Always after. |
| topping | A topping | one topping on a pizza | topping | Every order and every reply is toppings in a row. |
| flavor-map | The flavor map | a chart that places each flavor near the flavors it resembles | flavor-map | Pepperoni sits by salami. Pineapple is alone in a corner. |
| tip-jar | The tip jar | the jar where happy customers leave tips | tip-jar | The kitchen learns to fill the jar. |
| kitchen-scale | The kitchen scale | a scale for weighing every portion | kitchen-scale | Weigh every portion, trim to the house standard. |
| red-x, green-check, arrow | Markers | wrong, right, then | same | none |

## Scene templates

The model names a template and labelled props; `engine/render/scenes.mjs` owns
every coordinate, and `engine/render/props.mjs` owns every drawing (hand built
primitives, drawn in the page with rough.js in the shared palette: cream
`#FAF6EF`, charcoal `#2B2B2B`, sauce red `#C4472F`, basil `#3E7C4F`, dough
`#E8C07D`, git blue `#4078C0`).

| Template | Depicts | Props |
| --- | --- | --- |
| kitchen-map | a floor plan of the shop, labelled things in one room | 2 to 6 |
| one-cook-juggling | the first prop in the middle, the rest orbiting and falling | 2 to 6 |
| stations-row | each prop on its own counter, side by side | 2 to 4 |
| order-journey-strip | numbered steps with arrows, left to right | 3 to 5 |
| split-before-after | left side gets a red X, right side a green check | 2 to 6 |
| house-rules-wall | props pinned as cards on a wall, the label is the rule | 1 to 4 |
| spotlight | one big prop centre stage, up to two small ones beside it | 1 to 3 |

## Extending the world

Add an entity to `engine/world/world.json` with its concept, prop id and gag, and
a drawing with the same prop id in `engine/render/props.mjs`. The control "every
world entity has a drawing and every template a layout" fails until both halves
exist. Mirror the row here.
