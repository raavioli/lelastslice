// The art the page loaded, held until the map reads it. main.tsx sets it once, before the first render; tests never run
// main.tsx, so it stays empty there and every test sees the drawn stadium (doc-19 section 2, art-empty-in-tests).
import type { ArtAsset } from './manifest'

let art: ArtAsset[] = []

export const getArt = (): ArtAsset[] => art
export const setArt = (next: ArtAsset[]): void => {
  art = next
}
