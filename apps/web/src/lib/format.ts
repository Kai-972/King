import type { MarketSpec, Side } from "@king/engine";

/** Format integer ticks as exact USD price string (never rounds away tick precision). */
export function formatPrice(ticks: number | null, market: MarketSpec): string {
  if (ticks === null || !Number.isFinite(ticks)) return "—";
  const neg = ticks < 0;
  const abs = Math.abs(ticks);
  const scale = Math.round(1 / market.tickSize);
  const whole = Math.floor(abs / scale);
  const frac = abs % scale;
  const fracStr = String(frac).padStart(market.displayDecimals, "0");
  return `${neg ? "-" : ""}$${whole}.${fracStr}`;
}

/** Format virtual P&L ticks separately from token amounts.
 *  Fixture (tickSize 0.01): "+10¢", "-3¢", "0¢".
 *  Live SOL/USD (tickSize 0.0001): "+$0.0042" or "+42 ticks". */
export function formatVirtualPnl(ticks: number, market: MarketSpec): string {
  if (ticks === 0) return market.tickSize === 0.01 ? "0¢" : "$0.0000";
  const sign = ticks > 0 ? "+" : "-";
  const abs = Math.abs(ticks);
  if (market.tickSize === 0.01) {
    return `${sign}${abs}¢`;
  }
  const scale = Math.round(1 / market.tickSize);
  const whole = Math.floor(abs / scale);
  const frac = String(abs % scale).padStart(market.displayDecimals, "0");
  return `${sign}$${whole}.${frac}`;
}

/** Format bigint token base units with exact decimals, never using float math. */
export function formatTokenAmount(
  amount: bigint,
  decimals: number,
  minFractionDigits = 2,
  maxFractionDigits = decimals,
): string {
  const neg = amount < 0n;
  const abs = neg ? -amount : amount;
  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const fracRaw = (abs % divisor).toString().padStart(decimals, "0");
  let trimmed = fracRaw.replace(/0+$/, "");
  if (trimmed.length < minFractionDigits) {
    trimmed = trimmed.padEnd(minFractionDigits, "0");
  }
  if (trimmed.length > maxFractionDigits) {
    trimmed = trimmed.slice(0, maxFractionDigits);
  }
  // If positive micro-amount would render as 0.00, keep significant digits up to decimals
  if (abs > 0n && whole === 0n && /^0*$/.test(trimmed)) {
    trimmed = fracRaw.replace(/0+$/, "");
  }
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${wholeStr}${trimmed.length > 0 ? `.${trimmed}` : ""}`;
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export function sideLabel(side: Side): string {
  if (side === 1) return "Long";
  if (side === -1) return "Short";
  return "Flat";
}

export function sideArrow(side: Side): string {
  if (side === 1) return "↑";
  if (side === -1) return "↓";
  return "—";
}

export function shortAddress(address: string | null): string {
  if (!address) return "—";
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function ordinal(rank: number): string {
  return `#${rank}`;
}

export interface LocalProfile {
  alias: string;
  avatarId: number;
}

const PROFILE_STORAGE_KEY = "king:profile:v1";

export function loadLocalProfile(): LocalProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalProfile>;
      if (typeof parsed.alias === "string" && typeof parsed.avatarId === "number") {
        return { alias: parsed.alias.slice(0, 18), avatarId: Math.abs(parsed.avatarId) % 12 };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { alias: "Nova", avatarId: 2 };
}

export function saveLocalProfile(profile: LocalProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function avatarIdForAlias(alias: string, seatIndex: number): number {
  const known: Record<string, number> = {
    Kai: 0,
    Mia: 1,
    Nova: 2,
    You: 2,
    Leo: 3,
    Rina: 4,
    Devon: 5,
  };
  if (alias in known) return known[alias]!;
  return (seatIndex + alias.length) % 12;
}
