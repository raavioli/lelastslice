/** The declarations of the first rule whose selector is exactly `selector` and that holds `needle`, over any number of lines, with comments taken out. */
export function block(css: string, selector: string, needle: string): string {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1]!.trim().replace(/\s+/g, ' ') === selector && m[2]!.includes(needle)) return m[2]!
  }
  return ''
}
