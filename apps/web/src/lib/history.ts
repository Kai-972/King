import type { MarketSpec } from "@king/engine";

export interface LocalHistoryEntry {
  id: string;
  timestamp: number;
  mode: "practice" | "recorded";
  code: string;
  label: string;
  rank: number;
  seats: number;
  scoreTicks: number;
  market: MarketSpec;
  bankMark: number | null;
  href: string;
}

const HISTORY_KEY = "king:history:v1";
const MAX_LOCAL_ENTRIES = 20;

export function loadLocalHistory(): LocalHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LocalHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalHistoryEntry(entry: LocalHistoryEntry): void {
  try {
    const existing = loadLocalHistory().filter((e) => e.id !== entry.id);
    const next = [entry, ...existing].slice(0, MAX_LOCAL_ENTRIES);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
