/**
 * E2E through the REAL browser client (createKingClient) against the running keeper:
 * keeper hosts a 2-seat room with 1 bot, this script plays the human seat with a Keypair "wallet".
 * Run: pnpm --filter @king/keeper human   (keeper must be running: pnpm --filter @king/keeper start)
 */
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { createKingClient, sendIxs, baseConnection, type RoundView } from "@king/sdk";
import { log } from "./lifecycle";
import { operator } from "./env";

const store = new Map<string, string>();
(globalThis as any).localStorage ??= {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
};

async function main() {
  const human = Keypair.generate();
  await sendIxs(baseConnection(), [SystemProgram.transfer({ fromPubkey: operator().publicKey, toPubkey: human.publicKey, lamports: 50_000_000 })], [operator()]);
  const wallet = { publicKey: human.publicKey, signTransaction: async <T extends Transaction>(tx: T) => { tx.partialSign(human); return tx; } };
  const king = createKingClient({ wallet, keeperUrl: "http://localhost:8787" });

  const { roundId } = await king.requestPracticeRoom({ capacity: Number(process.argv[2] ?? 2) });
  log("room", roundId, (await king.listRounds()).find((r) => r.roundId === roundId)?.label);
  const join = await king.joinRound(roundId);
  log("joined seat", join.seat, join.signature);

  let live = null as Awaited<ReturnType<typeof king.connectLive>> | null;
  for (let i = 0; i < 60 && !live; i++) {
    const v = await king.getRound(roundId);
    if (v.layer === "tee" && v.phase === "opening") live = await king.connectLive(roundId);
    else await new Promise((r) => setTimeout(r, 300));
  }
  if (!live) throw new Error("round never opened");
  log("opening ack", JSON.stringify(await live.submitOpening(1)));
  live.onPlan((p) => p.armed && log("plan armed", JSON.stringify(p.armed)));

  let last: RoundView | null = null;
  let planned = -1;
  await new Promise<void>((done) => {
    live!.onRound(async (v) => {
      last = v;
      if (v.mark % 15 === 0 || v.seats.some((s) => s.bankMark === v.mark)) log(`${v.phase} M${v.mark} price ${v.priceTicks} scores ${v.seats.map((s) => `${s.alias}:${s.score}${s.bankMark ? `(banked M${s.bankMark})` : ""}`).join(" ")}`);
      if (v.phase === "live" && v.nextBoundary && v.nextBoundary !== planned && v.mark % 3 === 1) {
        planned = v.nextBoundary;
        const meSeat = v.seats.find((s) => s.isMe)!;
        const behind = v.seats.some((s) => !s.isMe && s.score >= meSeat.score);
        const ack = await live!.submitPlan(behind ? { side: (Math.random() < 0.5 ? 1 : -1) as 1 | -1, target: 1 } : {});
        if (!ack.ok) log("plan rejected", ack.reason);
      }
      if (v.phase === "settled" || v.phase === "voided") done();
    });
  });
  live.close();
  const v = last!;
  log("final", v.phase, "awards", v.awards?.map(String).join(","));
  const receipt = await king.getReceipt(roundId);
  log("receipt", receipt.status, receipt.amount.toString());
  if (receipt.status === "claimable") log("claim", (await king.claim(roundId)).signature);
  log("HUMAN E2E OK", roundId);
  process.exit(0);
}
main().catch((e) => { console.error("HUMAN E2E FAILED", e); process.exit(1); });
