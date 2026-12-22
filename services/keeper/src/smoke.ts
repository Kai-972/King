/**
 * Devnet E2E smoke (S1, S2-lite, S4): bots-only round on devnet-tee from create to claim.
 * Run: pnpm --filter @king/keeper smoke [capacity=2] [poolUnits=1000000]
 */
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { Connection } from "@solana/web3.js";
import { DEVNET, phaseName, planPda } from "@king/sdk";
import { Keeper, log } from "./lifecycle";
import { operator, pk, readDeployment } from "./env";

async function main() {
  const capacity = Number(process.argv[2] ?? 2);
  const pool = BigInt(process.argv[3] ?? 1_000_000);
  const dep = readDeployment();
  const k = new Keeper(operator(), pk(dep.prizeMint));

  const { roundId, round } = await k.createRound(capacity, pool);
  const bots: import("./lifecycle").Bot[] = [];
  for (let s = 0; s < capacity; s++) bots.push(await k.addBot(round, s));
  await k.lockDelegateStart(roundId);
  await Promise.all(bots.map((b) => k.connectBot(b)));

  // Privacy check (S2-lite): anonymous TEE read of a plan must not return data.
  const anon = new Connection(DEVNET.teeRpc, "confirmed");
  const anonPlan = await anon.getAccountInfo(planPda(round, 0)).catch((e) => `error: ${String(e).slice(0, 80)}`);
  log("S2 anonymous plan read ->", anonPlan === null ? "hidden (null)" : typeof anonPlan === "string" ? anonPlan : `VISIBLE ${anonPlan.data.length} bytes`);
  const ownPlan = await bots[0]!.teeConn!.getAccountInfo(planPda(round, 0));
  log("S2 owner plan read ->", ownPlan ? `visible to owner (${ownPlan.data.length} bytes)` : "null");

  for (const b of bots) await k.botOpening(b, round, Math.random() < 0.5 ? 1 : -1);
  log("openings submitted");

  let lastPlanned = -1;
  const final = await k.runTicks(round, async (r) => {
    if (phaseName(r.phase) !== "live" && phaseName(r.phase) !== "countdown") return;
    const windowStart = Math.floor(r.mark / 3) * 3;
    if (windowStart === lastPlanned) return;
    lastPlanned = windowStart;
    await Promise.all(bots.map((b) => k.botPlan(b, round, r).catch((e) => log(`bot ${b.seat} plan rejected`, String(e).slice(0, 160)))));
  });
  const banks = final.seats.slice(0, capacity).map((s) => s.bankMark);
  log("bank marks", banks.join(","), "tape M90", (final.tape as number[])[90]);

  await k.settle(round, capacity);
  const settled = await k.fetchBase(round);
  log("on base:", phaseName(settled.phase), "awards", settled.seats.slice(0, capacity).map((s) => s.award.toString()).join(","));
  for (const b of bots) {
    const s = settled.seats[b.seat]!;
    if (s.award.gtn(0)) {
      const sig = await k.claim(b.wallet, round, b.seat);
      const bal = await getAccount(k.base, getAssociatedTokenAddressSync(k.mint, b.wallet.publicKey));
      log(`seat ${b.seat} claimed ${s.award.toString()} -> balance ${bal.amount}`, sig);
    }
  }
  log(`SMOKE OK round ${roundId} ${round.toBase58()}`);
}
main().catch((e) => {
  console.error("SMOKE FAILED", e);
  process.exit(1);
});
