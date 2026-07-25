/**
 * Normalizes a keyboard combo to a single canonical string, e.g. "Ctrl+Shift+N"
 * or "F1" or "Escape". Modifier order is always Ctrl, Shift, Alt so the same
 * physical combo always produces the same string regardless of press order.
 */
export function comboFromEvent(event: KeyboardEvent): string {
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Ctrl");
  if (event.shiftKey) parts.push("Shift");
  if (event.altKey) parts.push("Alt");

  const key = event.key;
  // Modifier keys pressed alone aren't a combo yet.
  if (["Control", "Shift", "Alt", "Meta"].includes(key)) return "";

  const normalizedKey = key.length === 1 ? key.toUpperCase() : key;
  parts.push(normalizedKey === "," ? "," : normalizedKey);
  return parts.join("+");
}

/** Whether a keydown event, while an input/textarea/select has focus, should
 *  still be treated as a shortcut. Letter/number combos without a modifier
 *  would otherwise fight with normal typing, so those are suppressed inside
 *  form fields — function keys and modifier combos still fire everywhere. */
export function shouldIgnoreInFormField(event: KeyboardEvent, combo: string): boolean {
  const target = event.target as HTMLElement | null;
  const isFormField =
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;
  if (!isFormField) return false;
  const isFunctionKey = /^F\d{1,2}$/.test(combo);
  const hasModifier = combo.includes("Ctrl") || combo.includes("Alt");
  const isEscape = combo === "Escape";
  return !isFunctionKey && !hasModifier && !isEscape;
}
