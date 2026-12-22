/**
 * Round lifecycle driver (ARCHITECTURE §8.3, H1). Every step is permissionless except `tick`,
 * which the program restricts to Round.keeper. Never logs session keys or plan contents.
 */
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram, type Connection } from "@solana/web3.js";
import {
  DELEGATION_PROGRAM_ID,
  KING_PROGRAM_ID,
  baseConnection,
  configPda,
  ix,
  keypairWallet,
  phaseName,
  programFor,
  readProgram,
  roundPda,
  sendIxs,
  teeAuthForKeypair,
  teeConnection,
  waitFor,
  type KingProgram,
  type RoundAccount,
} from "@king/sdk";

export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

export interface Bot {
  wallet: Keypair;
  session: Keypair;
  seat: number;
  tee?: KingProgram;
  teeConn?: Connection;
  revision: number;
}

export class Keeper {
  readonly base = baseConnection();
  readonly baseProgram: KingProgram;
  tee!: Connection;
  teeProgram!: KingProgram;
  private teeReady: Promise<void> | null = null;

  constructor(readonly op: Keypair, readonly mint: PublicKey) {
    this.baseProgram = programFor(this.base, keypairWallet(op));
  }

  async ensureTee() {
    this.teeReady ??= (async () => {
      const auth = await teeAuthForKeypair(this.op);
      this.tee = teeConnection(auth);
      this.teeProgram = programFor(this.tee, keypairWallet(this.op));
    })();
    return this.teeReady;
  }

  async createRound(capacity: number, pool: bigint): Promise<{ roundId: number; round: PublicKey; sig: string }> {
    const cfg = await this.baseProgram.account.config.fetch(configPda());
    const roundId = cfg.nextRoundId.toNumber();
    const hostToken = getAssociatedTokenAddressSync(this.mint, this.op.publicKey);
    const sig = await sendIxs(this.base, [await ix.createRound(this.baseProgram, { host: this.op.publicKey, mint: this.mint, hostToken, roundId, capacity, pool })], [this.op]);
    log(`round ${roundId} created (cap ${capacity}, pool ${pool})`, sig);
    return { roundId, round: roundPda(roundId), sig };
  }

  /** Bot = keeper-owned wallet that joins like anyone else (H5). */
  async addBot(round: PublicKey, seat: number): Promise<Bot> {
    const wallet = Keypair.generate();
    const session = Keypair.generate();
    const fund = SystemProgram.transfer({ fromPubkey: this.op.publicKey, toPubkey: wallet.publicKey, lamports: 30_000_000 });
    await sendIxs(this.base, [fund], [this.op]);
    const p = programFor(this.base, keypairWallet(wallet));
    await sendIxs(this.base, [await ix.joinRound(p, { wallet: wallet.publicKey, round, seat, sessionKey: session.publicKey })], [wallet]);
    log(`bot joined seat ${seat}`);
    return { wallet, session, seat, revision: 0 };
  }

  async fetchBase(round: PublicKey): Promise<RoundAccount> {
    return this.baseProgram.account.round.fetch(round);
  }
  async fetchTee(round: PublicKey): Promise<RoundAccount> {
    const info = await this.tee.getAccountInfo(round, "confirmed");
    if (!info) throw new Error("round not on TEE yet");
    return readProgram(this.tee).coder.accounts.decode("round", info.data);
  }

  /** Base: lock + delegate plans + delegate round. Then TEE: permissions + start. */
  async lockDelegateStart(roundId: number) {
    const round = roundPda(roundId);
    const r = await this.fetchBase(round);
    const n = r.seatCount;
    const p = this.baseProgram;
    const payer = this.op.publicKey;
    const first = [await ix.lockRound(p, round)];
    const plans = await Promise.all(Array.from({ length: n }, (_, seat) => ix.delegatePlan(p, { payer, round, seat })));
    log("lock+delegate plans", await sendIxs(this.base, [...first, ...plans.slice(0, 2)], [this.op]));
    for (let i = 2; i < plans.length; i += 3) log("delegate plans", await sendIxs(this.base, plans.slice(i, i + 3), [this.op]));
    log("delegate round", await sendIxs(this.base, [await ix.delegateRound(p, { payer, roundId })], [this.op]));

    await this.ensureTee();
    await waitFor(async () => {
      const info = await this.tee.getAccountInfo(round, "confirmed");
      return !!info && info.owner.equals(KING_PROGRAM_ID);
    }, "round visible on TEE", 60_000);
    const perms = await Promise.all(Array.from({ length: n }, (_, seat) => ix.initPermission(this.teeProgram, { payer, round, seat })));
    for (let i = 0; i < perms.length; i += 3) log("permissions", await sendIxs(this.tee, perms.slice(i, i + 3), [this.op]));
    log("start", await sendIxs(this.tee, [await ix.startRound(this.teeProgram, round)], [this.op]));
  }

  async tick(round: PublicKey, feed: PublicKey, seats: number) {
    return sendIxs(this.tee, [await ix.tick(this.teeProgram, { keeper: this.op.publicKey, round, feed, seats })], [this.op]);
  }

  /** Tick ~4x/s until Ended/Voided; `onState` runs after each fresh read (bots, UI cache). */
  async runTicks(round: PublicKey, onState?: (r: RoundAccount) => Promise<void>) {
    let r = await this.fetchTee(round);
    let lastMark = -1;
    let errors = 0;
    while (!["ended", "voided", "settled"].includes(phaseName(r.phase))) {
      try {
        await this.tick(round, r.feed, r.seatCount);
        errors = 0;
      } catch (e) {
        if (++errors % 10 === 1) log("tick error", String(e).slice(0, 300));
      }
      r = await this.fetchTee(round);
      if (r.mark !== lastMark) {
        lastMark = r.mark;
        if (r.mark % 10 === 0 || r.mark >= 85) log(`${phaseName(r.phase)} M${r.mark} scores`, r.seats.slice(0, r.seatCount).map((s) => s.score.toString()).join(","));
      }
      if (onState) await onState(r).catch((e) => log("onState error", String(e).slice(0, 200)));
      await new Promise((res) => setTimeout(res, 200));
    }
    log(`round finished: ${phaseName(r.phase)} void=${phaseName(r.voidReason)} awards`, r.seats.slice(0, r.seatCount).map((s) => s.award.toString()).join(","));
    return r;
  }

  /** TEE: scrub + close permissions, commit+undelegate; wait until Round is back on base. */
  async settle(round: PublicKey, seats: number) {
    await this.ensureTee();
    const payer = this.op.publicKey;
    const closes = await Promise.all(Array.from({ length: seats }, (_, seat) => ix.closePermission(this.teeProgram, { payer, round, seat })));
    for (let i = 0; i < closes.length; i += 3) log("close permissions", await sendIxs(this.tee, closes.slice(i, i + 3), [this.op]));
    const sig = await sendIxs(this.tee, [await ix.settleRound(this.teeProgram, { payer, round, seats })], [this.op]);
    log("settle (commit+undelegate) scheduled", sig);
    await waitFor(async () => {
      const info = await this.base.getAccountInfo(round, "confirmed");
      return !!info && info.owner.equals(KING_PROGRAM_ID) && !info.owner.equals(DELEGATION_PROGRAM_ID);
    }, "round back on base", 120_000, 1500);
    log("round back on base");
    return sig;
  }

  // ---------- bots ----------
  async connectBot(bot: Bot) {
    const auth = await teeAuthForKeypair(bot.session);
    bot.teeConn = teeConnection(auth);
    bot.tee = programFor(bot.teeConn, keypairWallet(bot.session));
  }

  async botOpening(bot: Bot, round: PublicKey, side: 1 | -1) {
    await sendIxs(bot.teeConn!, [await ix.submitOpening(bot.tee!, { sessionKey: bot.session.publicKey, round, seat: bot.seat, side })], [bot.session]);
  }

  /** Simple public-information policy: trend over the last window, sometimes arm Bank at #1. */
  async botPlan(bot: Bot, round: PublicKey, r: RoundAccount) {
    const boundary = (Math.floor(r.mark / 3) + 1) * 3;
    if (boundary > 87) return;
    const tape = r.tape as number[];
    const move = (tape[r.mark] ?? 0) - (tape[Math.max(0, r.mark - 3)] ?? 0);
    const side = move > 0 ? 1 : move < 0 ? -1 : Math.random() < 0.5 ? 1 : -1;
    const me = r.seats[bot.seat]!;
    const better = r.seats.slice(0, r.seatCount).filter((s, i) => i !== bot.seat && s.score.gt(me.score)).length;
    const target = better > 0 && Math.random() < 0.35 ? 1 : 0;
    bot.revision += 1;
    await sendIxs(bot.teeConn!, [await ix.submitPlan(bot.tee!, {
      sessionKey: bot.session.publicKey, round, seat: bot.seat, boundary, side, target, revision: bot.revision, seenExitGen: me.exitGen,
    })], [bot.session]);
  }

  async claim(wallet: Keypair, round: PublicKey, seat: number) {
    const p = programFor(this.base, keypairWallet(wallet));
    return sendIxs(this.base, [await ix.claim(p, { wallet: wallet.publicKey, round, mint: this.mint, seat })], [wallet]);
  }
}
