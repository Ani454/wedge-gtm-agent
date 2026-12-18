import type { ArchivedRun, Kit } from "./types";

const KEY = "wedge-runs";
const MAX = 25;

export function loadRuns(): ArchivedRun[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveRun(kit: Kit) {
  const runs = [{ at: new Date().toISOString(), kit }, ...loadRuns()].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(runs));
  } catch {
    /* storage full: ignore */
  }
}
