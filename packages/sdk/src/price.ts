/**
 * Public SOL/USD price preview from the MagicBlock ER oracle copy (the base-layer copy is stale).
 * For display only: official marks come from the program's tick.
 */
import { Connection, PublicKey, type Commitment } from "@solana/web3.js";
import { DEVNET, PRICING_ORACLE_PROGRAM_ID } from "./constants";

export const PUBLIC_ER_RPC = "https://devnet-as.magicblock.app";
/** The stored exponent is wrong (+8); the feed is always 1e-8 USD. */
export const PRICE_EXPONENT = -8;
export const RAW_PER_TICK = 10_000n;

export interface PriceSample {
  /** raw price, 1e-8 USD */
  raw: bigint;
  /** $0.0001 ticks, raw / 10_000 rounded half up */
  ticks: number;
  /** unix seconds */
  publishTime: number;
  conf: bigint;
}

export interface PriceSubscribeOptions {
  rpcUrl?: string;
  feed?: PublicKey;
  intervalMs?: number;
  commitment?: Commitment;
  /** Emit every poll even if the sample didn't change. Default false. */
  emitDuplicates?: boolean;
  onError?: (e: unknown) => void;
}

/** raw (1e-8 USD) → $0.0001 ticks, half up. null if raw <= 0. */
export function rawToTicks(raw: bigint): number | null {
  if (raw <= 0n) return null;
  return Number((raw + RAW_PER_TICK / 2n) / RAW_PER_TICK);
}

/** Decode a pyth-receiver PriceUpdateV2 account. Returns null if malformed or price <= 0. */
export function decodePriceUpdateV2(data: Uint8Array): PriceSample | null {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8 + 32; // discriminator + write_authority
  if (data.length < o + 1) return null;
  const tag = dv.getUint8(o);
  o += 1;
  if (tag === 0) o += 1; // Partial { num_signatures: u8 }
  else if (tag !== 1) return null; // 1 = Full
  o += 32; // feed_id
  if (data.length < o + 8 + 8 + 4 + 8) return null;
  const raw = dv.getBigInt64(o, true);
  o += 8;
  const conf = dv.getBigUint64(o, true);
  o += 8;
  o += 4; // exponent: ignored (stored value is wrong), use PRICE_EXPONENT
  const publishTime = Number(dv.getBigInt64(o, true));
  const ticks = rawToTicks(raw);
  if (ticks === null) return null;
  return { raw, ticks, publishTime, conf };
}

/** Poll the ER oracle account (default every 400 ms). Returns an unsubscribe function. */
export function subscribeSolUsdPrice(cb: (s: PriceSample) => void, opts: PriceSubscribeOptions = {}): () => void {
  const conn = new Connection(opts.rpcUrl ?? PUBLIC_ER_RPC, opts.commitment ?? "processed");
  const feed = opts.feed ?? DEVNET.solUsdFeed;
  const interval = opts.intervalMs ?? 400;
  let stopped = false;
  let last: PriceSample | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const poll = async () => {
    try {
      const info = await conn.getAccountInfo(feed, opts.commitment ?? "processed");
      if (info && info.owner.equals(PRICING_ORACLE_PROGRAM_ID)) {
        const s = decodePriceUpdateV2(info.data);
        if (s && (opts.emitDuplicates || !last || s.raw !== last.raw || s.publishTime !== last.publishTime)) {
          last = s;
          if (!stopped) cb(s);
        }
      } else if (info) {
        opts.onError?.(new Error(`unexpected feed owner ${info.owner.toBase58()}`));
      }
    } catch (e) {
      opts.onError?.(e);
    } finally {
      if (!stopped) timer = setTimeout(poll, interval);
    }
  };
  void poll();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
