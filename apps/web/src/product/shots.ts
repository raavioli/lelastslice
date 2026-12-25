// The real pages, captured by e2e/product-shots.spec.ts into ./shots/<page>.png (a page's id, or "test", "roadmap" or "campus").
// The product page shows only the six episode pages (lecture, practice, handout, deck, formulas, takeaways); test, roadmap and
// campus are kept, unused by the page, until the capture is cleaned up.
const files = import.meta.glob('./shots/*.png', { eager: true, import: 'default' }) as Record<string, string>

/** The shot of each page by id: lecture, practice, handout, deck, formulas, takeaways, test, roadmap and campus. */
export const SHOTS: Record<string, string> = Object.fromEntries(Object.entries(files).map(([path, url]) => [/\/([^/]+)\.png$/.exec(path)![1]!, url]))

/** The size of every shot, in pixels: the Episode window at 1280 by 800. shots.test.ts reads each file's own size. */
export const SHOT_SIZE = { width: 794, height: 669 }
