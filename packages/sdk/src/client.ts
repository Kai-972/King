/**
 * Real devnet client implementing KingClient (docs/INTERFACES.md §2).
 * Wallet popups: joinRound (1 tx) and claim (1 tx). Everything live is signed by a round-scoped
 * session key held in localStorage (`king.session.<roundId>`), which is worthless after the round.
 */
import { LIVE_SOL_USD, estTimeRewards, nextBoundary as engineNextBoundary, type Side } from "@king/engine";
import { Connection, Keypair, PublicKey, Transaction, type TransactionInstruction } from "@solana/web3.js";
import deployment from "./deployment.json";
import {
  baseConnection,
  confirmByPolling,
  decodePlan,
  fetchRound,
  ix,
  phaseName,
  planPda,
  readProgram,
  roundPda,
  sendIxs,
  teeAuthForKeypair,
  teeConnection,
  type RoundAccount,
} from "./chain";
import { DEVNET } from "./constants";
import type {
  Ack,
  AckRejectReason,
  CreateRoundParams,
  KingClient,
  LiveSession,
  LiveStatus,
  MintInfo,
  Phase,
  PlanView,
  Receipt,
  RoundSummary,
  RoundView,
  Unsubscribe,
  Watcher,
} from "./types";

export interface BrowserWallet {
  publicKey: PublicKey | null;
  signTransaction<T extends Transaction>(tx: T): Promise<T>;
}

export interface KingClientOptions {
  wallet?: BrowserWallet | null;
  keeperUrl?: string;
  pollMs?: number;
}

const MINT: MintInfo = { address: deployment.prizeMint, decimals: deployment.prizeMintDecimals, symbol: "test USDC" };
const short = (k: string) => `${k.slice(0, 4)}…${k.slice(-4)}`;
const ERRORS: Record<number, AckRejectReason> = {
  6000: "not-live", 6004: "missed-cutoff", 6005: "stale-revision", 6006: "stale-revision",
  6007: "final-lock", 6008: "flat-needs-side", 6009: "invalid-target", 6021: "missed-cutoff",
};

export function ackReason(e: unknown): AckRejectReason {
  const m = String((e as Error)?.message ?? e);
  const hex = m.match(/custom program error: 0x([0-9a-f]+)/i);
  const code = hex ? parseInt(hex[1]!, 16) : Number(m.match(/"Custom":(\d+)/)?.[1] ?? NaN);
  return ERRORS[code] ?? "network";
}

function sessionFor(roundId: string): Keypair | null {
  const raw = globalThis.localStorage?.getItem(`king.session.${roundId}`);
  return raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))) : null;
}
function storeSession(roundId: string, kp: Keypair) {
  globalThis.localStorage?.setItem(`king.session.${roundId}`, JSON.stringify(Array.from(kp.secretKey)));
}

const PHASES: Record<string, Phase> = {
  open: "open", locked: "locked", opening: "opening", countdown: "countdown",
  live: "live", ended: "ended", settled: "settled", voided: "voided",
};

export function toRoundView(
  roundId: string,
  r: RoundAccount,
  layer: "base" | "tee",
  me: string | null,
  bots: Set<string> = new Set(),
): RoundView {
  let phase = PHASES[phaseName(r.phase)] ?? "open";
  if (phase === "ended" && layer === "base") phase = "settled";
  const live = phase === "live" || phase === "ended" || phase === "settled";
  const anchor = Number(r.anchorTicks.toString());
  const tape = (r.tape as number[]).map((t, m) => (live && m <= r.mark ? anchor + t : null));
  const seats = r.seats.slice(0, r.capacity).map((s, i) => {
    const wallet = s.occupied ? s.wallet.toBase58() : null;
    const isMe = !!wallet && wallet === me;
    const isBot = !!wallet && bots.has(wallet);
    return {
      seat: i,
      alias: isMe ? "You" : wallet ? (isBot ? `Bot ${i + 1}` : short(wallet)) : `Seat ${i + 1}`,
      isBot,
      side: s.side as Side,
      score: Number(s.score.toString()),
      weight: s.weight,
      bankMark: s.bankMark > 0 ? s.bankMark : null,
      wallet,
      isMe,
    };
  });
  const pool = BigInt(r.pool.toString());
  const ended = phase === "ended" || phase === "settled";
  return {
    roundId,
    phase,
    layer,
    source: "live",
    capacity: r.capacity,
    seats,
    market: LIVE_SOL_USD,
    mark: r.mark,
    marksTotal: 90,
    priceTicks: live ? anchor + ((r.tape as number[])[r.mark] ?? 0) : null,
    anchorTicks: live ? anchor : null,
    tape,
    openingDeadline: phase === "opening" ? Number(r.openingDeadline.toString()) : null,
    t0: live ? Number(r.t0.toString()) : null,
    nextBoundary: phase === "live" || phase === "countdown" ? engineNextBoundary(r.mark) : null,
    pool,
    mint: MINT,
    estTimeReward: estTimeRewards(pool, seats.map((s) => s.weight)),
    awards: ended ? r.seats.slice(0, r.capacity).map((s) => BigInt(s.award.toString())) : null,
    voidReason: phase === "voided" ? phaseName(r.voidReason) : null,
    signatures: {},
  };
}

function toPlanView(data: Buffer | null, exitGen: number): PlanView {
  if (!data) return { openingSide: null, next: null, armed: null, exitGen };
  const p = decodePlan(data);
  return {
    openingSide: p.openingSide === 1 || p.openingSide === -1 ? p.openingSide : null,
    next: p.nextBoundary > 0
      ? { boundary: p.nextBoundary, side: p.hasSide ? (p.nextSide as Side) : null, target: p.nextTarget || null, revision: p.revision }
      : null,
    armed: p.armedTarget > 0 ? { target: p.armedTarget, untilMark: p.armedUntil } : null,
    exitGen,
  };
}

export function createKingClient(opts: KingClientOptions = {}): KingClient {
  const base = baseConnection();
  const anonTee = teeConnection(null);
  const keeperUrl = opts.keeperUrl ?? deployment.keeperUrl;
  const pollMs = opts.pollMs ?? 300;
  const wallet = opts.wallet ?? null;
  const me = () => wallet?.publicKey?.toBase58() ?? null;
  const botCache = new Map<string, Set<string>>();

  async function keeper<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${keeperUrl}${path}`, { ...init, headers: { "content-type": "application/json" } });
    if (!res.ok) throw new Error(`keeper ${path}: ${res.status} ${await res.text()}`);
    return res.json() as Promise<T>;
  }
  async function botsOf(roundId: string): Promise<Set<string>> {
    if (!botCache.has(roundId)) {
      const info = await keeper<{ bots: string[] }>(`/rounds/${roundId}`).catch(() => ({ bots: [] as string[] }));
      botCache.set(roundId, new Set(info.bots));
    }
    return botCache.get(roundId)!;
  }
  async function view(roundId: string, tee: Connection = anonTee) {
    const round = roundPda(BigInt(roundId));
    const res = await fetchRound(base, tee, round);
    if (!res) throw new Error(`round ${roundId} not found`);
    return { round, raw: res.account, view: toRoundView(roundId, res.account, res.layer, me(), await botsOf(roundId)) };
  }
  async function sendWithWallet(ixs: TransactionInstruction[]): Promise<string> {
    if (!wallet?.publicKey) throw new Error("connect a wallet first");
    const tx = new Transaction().add(...ixs);
    const { blockhash, lastValidBlockHeight } = await base.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = wallet.publicKey;
    const signed = await wallet.signTransaction(tx);
    const sig = await base.sendRawTransaction(signed.serialize(), { skipPreflight: false });
    await confirmByPolling(base, sig, lastValidBlockHeight);
    return sig;
  }
  function poller(fn: () => Promise<void>): Unsubscribe {
    let stop = false;
    (async () => {
      while (!stop) {
        await fn().catch(() => undefined);
        await new Promise((r) => setTimeout(r, pollMs));
      }
    })();
    return () => { stop = true; };
  }
  function roundStream(roundId: string, tee: Connection) {
    const subs = new Set<(r: RoundView) => void>();
    let last = "";
    let latest: RoundView | null = null;
    const stop = poller(async () => {
      if (!subs.size) return;
      const { view: v } = await view(roundId, tee);
      const key = `${v.phase}|${v.mark}|${v.layer}|${v.seats.map((s) => `${s.wallet}${s.side}${s.score}${s.bankMark}`).join()}`;
      latest = v;
      if (key !== last) {
        last = key;
        subs.forEach((cb) => cb(v));
      }
    });
    return {
      onRound(cb: (r: RoundView) => void): Unsubscribe {
        subs.add(cb);
        if (latest) cb(latest);
        return () => subs.delete(cb);
      },
      latest: () => latest,
      stop,
    };
  }

  return {
    isMock: false,
    get wallet() { return me(); },

    async listRounds(): Promise<RoundSummary[]> {
      const rows = await keeper<{ roundId: string; phase: Phase; capacity: number; seatsTaken: number; botsSeated: number; pool: string }[]>("/rounds");
      return rows.map((r) => ({
        ...r, source: "live", allowBots: r.botsSeated > 0, pool: BigInt(r.pool), mint: MINT, market: LIVE_SOL_USD,
        label: `Live SOL/USD · ${r.capacity} seats${r.botsSeated ? ` · ${r.botsSeated} bots seated` : ""}`,
      }));
    },

    async getRound(roundId) {
      return (await view(roundId)).view;
    },

    async createRound(params: CreateRoundParams) {
      const bots = params.allowBots ? params.capacity - 1 : 0;
      const r = await keeper<{ roundId: string; signature: string }>("/rooms", {
        method: "POST", body: JSON.stringify({ capacity: params.capacity, bots, pool: params.pool.toString() }),
      });
      return r;
    },

    async requestPracticeRoom({ capacity }) {
      return keeper<{ roundId: string }>("/rooms", { method: "POST", body: JSON.stringify({ capacity, bots: capacity - 1 }) });
    },

    async joinRound(roundId, seat) {
      const { round, raw } = await view(roundId);
      const taken = raw.seats.slice(0, raw.capacity).map((s) => s.occupied);
      const target = seat ?? taken.findIndex((t) => !t);
      if (target < 0 || taken[target]) throw new Error("no free seat");
      const session = sessionFor(roundId) ?? Keypair.generate();
      storeSession(roundId, session);
      const p = readProgram(base);
      const sig = await sendWithWallet([await ix.joinRound(p, { wallet: wallet!.publicKey!, round, seat: target, sessionKey: session.publicKey })]);
      return { seat: target, signature: sig };
    },

    async leaveRound() {
      throw new Error("leave is not wired in the hackathon build");
    },

    async connectLive(roundId): Promise<LiveSession> {
      const session = sessionFor(roundId);
      if (!session) throw new Error("no session key for this round on this device; join first");
      let status: LiveStatus = "connecting";
      const auth = await teeAuthForKeypair(session);
      const tee = teeConnection(auth);
      const program = readProgram(tee);
      const stream = roundStream(roundId, tee);
      status = "live";
      const round = roundPda(BigInt(roundId));
      const mySeat = () => stream.latest()?.seats.find((s) => s.isMe)?.seat ?? -1;
      let planRevision = 0;
      const planSubs = new Set<(p: PlanView) => void>();
      let lastPlan = "";
      const stopPlan = poller(async () => {
        const seat = mySeat();
        if (seat < 0 || !planSubs.size) return;
        const latest = stream.latest()!;
        if (latest.layer === "base") return;
        const info = await tee.getAccountInfo(planPda(round, seat), "confirmed");
        const raw = latest && (await view(roundId, tee)).raw;
        const pv = toPlanView(info?.data ?? null, raw ? raw.seats[seat]!.exitGen : 0);
        planRevision = Math.max(planRevision, pv.next?.revision ?? 0);
        const key = JSON.stringify(pv);
        if (key !== lastPlan) {
          lastPlan = key;
          planSubs.forEach((cb) => cb(pv));
        }
      });
      const send = async (build: (seat: number, raw: RoundAccount) => Promise<TransactionInstruction>, boundary: number): Promise<Ack> => {
        const seat = mySeat();
        if (seat < 0) return { ok: false, reason: "not-live" };
        try {
          const { raw } = await view(roundId, tee);
          await sendIxs(tee, [await build(seat, raw)], [session]);
          return { ok: true, revision: planRevision, boundary };
        } catch (e) {
          return { ok: false, reason: ackReason(e) };
        }
      };
      return {
        onRound: (cb) => stream.onRound(cb),
        onPlan(cb) {
          planSubs.add(cb);
          return () => planSubs.delete(cb);
        },
        status: () => status,
        close() {
          stream.stop();
          stopPlan();
          status = "lost";
        },
        submitOpening: (side) => send((seat) => ix.submitOpening(program, { sessionKey: session.publicKey, round, seat, side }), 0),
        async submitPlan(plan) {
          const v = stream.latest() ?? (await view(roundId, tee)).view;
          const boundary = engineNextBoundary(v.mark);
          if (boundary === null) return { ok: false, reason: "final-lock" };
          const clear = plan.side === undefined && plan.target === undefined;
          planRevision += 1;
          const revision = planRevision;
          const ack = await send((seat, raw) => ix.submitPlan(program, {
            sessionKey: session.publicKey, round, seat, boundary,
            side: clear || plan.side === undefined ? 2 : plan.side, target: plan.target ?? 0,
            revision, seenExitGen: raw.seats[seat]!.exitGen,
          }), boundary);
          return ack.ok ? { ok: true, revision, boundary } : ack;
        },
      };
    },

    async getReceipt(roundId): Promise<Receipt> {
      const { view: v, raw } = await view(roundId);
      const w = me() ?? "";
      const seat = v.seats.find((s) => s.isMe);
      if (!seat) return { status: "none", amount: 0n, wallet: w };
      if (v.phase === "voided") return { status: "void", amount: 0n, wallet: w };
      const amount = v.awards?.[seat.seat] ?? 0n;
      if (v.phase === "ended") return { status: "provisional", amount, wallet: w };
      if (v.phase !== "settled" || amount === 0n) return { status: "none", amount, wallet: w };
      return { status: raw.seats[seat.seat]!.claimed ? "claimed" : "claimable", amount, wallet: w };
    },

    async claim(roundId) {
      const { round, view: v } = await view(roundId);
      const seat = v.seats.find((s) => s.isMe);
      if (!seat) throw new Error("connected wallet has no seat in this round");
      const sig = await sendWithWallet([await ix.claim(readProgram(base), { wallet: wallet!.publicKey!, round, mint: new PublicKey(MINT.address), seat: seat.seat })]);
      return { signature: sig };
    },

    async watch(roundId): Promise<Watcher> {
      const stream = roundStream(roundId, anonTee);
      return { onRound: (cb) => stream.onRound(cb), close: () => stream.stop() };
    },
  };
}

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${DEVNET.explorerCluster}`;
