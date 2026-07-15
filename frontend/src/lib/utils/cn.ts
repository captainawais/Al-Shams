import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge conditional class names while resolving conflicting Tailwind utilities
 * (e.g. `cn("p-2", condition && "p-4")` yields "p-4"). Used by every UI
 * primitive so consumers can safely override styling via a `className` prop.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
