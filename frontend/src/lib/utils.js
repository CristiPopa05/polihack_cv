import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/* Inițialele pentru avatarul contului (ex. „Ana Popescu” → „AP”). */
export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const value =
    (parts[0]?.[0] || "") + (parts.length > 1 ? parts.at(-1)[0] : "");
  return value.toUpperCase();
}
