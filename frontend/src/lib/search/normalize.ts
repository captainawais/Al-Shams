import { SEARCH_LEXICON } from "./lexicon";

/**
 * A search term plus every synonym from any lexicon group it belongs to.
 *
 * Lets a shopkeeper type "chawal" and still find a product named "Rice" —
 * matches the backend's `expand_search_term` in `apps/core/search.py`.
 */
export function expandSearchTerm(term: string): string[] {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return [];

  const variants = new Set([normalized]);
  for (const group of SEARCH_LEXICON) {
    const lowered = group.map((g) => g.toLowerCase());
    if (lowered.includes(normalized)) {
      lowered.forEach((v) => variants.add(v));
    }
  }
  return Array.from(variants);
}
