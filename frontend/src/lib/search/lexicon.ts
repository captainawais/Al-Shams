/**
 * Multilingual search lexicon.
 *
 * Karyana customers and staff search in whatever script/spelling they think
 * in — "chawal", "چاول", or "rice" for the same product. Each group lists
 * synonyms so a query in any of them matches the others.
 *
 * Mirrored on the backend at `backend/apps/core/search.py` — the two lists
 * must be kept in sync, since there is no shared runtime between them.
 */
export const SEARCH_LEXICON: string[][] = [
  ["rice", "chawal", "chaval", "چاول"],
  ["flour", "atta", "aata", "آٹا"],
  ["sugar", "cheeni", "chini", "چینی"],
  ["oil", "tel", "تیل"],
  ["ghee", "ghi", "گھی"],
  ["salt", "namak", "نمک"],
  ["tea", "chai", "chaye", "چائے"],
  ["milk", "doodh", "dodh", "دودھ"],
  ["daal", "dal", "daalain", "pulses", "دال"],
  ["spice", "spices", "masala", "masale", "مصالحہ"],
  ["chilli", "chili", "mirch", "مرچ"],
  ["chana", "chickpeas", "چنے"],
  ["wheat", "gandum", "گندم"],
  ["onion", "pyaz", "piyaz", "پیاز"],
  ["potato", "aloo", "alu", "آلو"],
  ["yogurt", "dahi", "دہی"],
];
