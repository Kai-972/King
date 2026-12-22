/**
 * Idempotent devnet setup: prize mint (Circle devnet USDC if the operator holds it, else own
 * 6-decimal test mint), operator token balance, Config PDA. Writes packages/sdk/src/deployment.json.
 * Run: pnpm --filter @king/keeper setup
 */
import { createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import { DEVNET, KING_PROGRAM_ID, baseConnection, configPda, keypairWallet, programFor } from "@king/sdk";
import { existsSync, readFileSync } from "node:fs";
import { DEPLOYMENT_FILE, operator, writeDeployment } from "./env";

const CIRCLE_DEVNET_USDC = new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

async function main() {
  const conn = baseConnection();
  const op = operator();
  console.log("operator", op.publicKey.toBase58(), (await conn.getBalance(op.publicKey)) / 1e9, "SOL");

  const prev = existsSync(DEPLOYMENT_FILE) ? JSON.parse(readFileSync(DEPLOYMENT_FILE, "utf8")) : null;
  let mint: PublicKey;
  let label: string;
  const circle = await getOrCreateAssociatedTokenAccount(conn, op, CIRCLE_DEVNET_USDC, op.publicKey).catch(() => null);
  if (circle && circle.amount >= 2_000_000n) {
    mint = CIRCLE_DEVNET_USDC;
    label = "USDC (devnet)";
    console.log("using Circle devnet USDC, balance", Number(circle.amount) / 1e6);
  } else if (prev?.prizeMint && prev.prizeMint !== CIRCLE_DEVNET_USDC.toBase58()) {
    mint = new PublicKey(prev.prizeMint);
    label = "test USDC";
  } else {
    mint = await createMint(conn, op, op.publicKey, null, 6);
    label = "test USDC";
    console.log("created test USDC mint", mint.toBase58());
  }
  if (label === "test USDC") {
    const ata = await getOrCreateAssociatedTokenAccount(conn, op, mint, op.publicKey);
    const bal = (await getAccount(conn, ata.address)).amount;
    if (bal < 100_000_000n) console.log("mint 1000 test USDC:", await mintTo(conn, op, mint, ata.address, op, 1_000_000_000n));
  }

  const program = programFor(conn, keypairWallet(op));
  const args = { validator: DEVNET.teeValidator, feed: DEVNET.solUsdFeed, keeper: op.publicKey, prizeMint: mint };
  const cfg = await program.account.config.fetchNullable(configPda());
  if (!cfg) {
    console.log("init_config:", await program.methods.initConfig(args).accountsPartial({ admin: op.publicKey }).rpc());
  } else if (!cfg.prizeMint.equals(mint) || !cfg.keeper.equals(op.publicKey) || !cfg.validator.equals(DEVNET.teeValidator)) {
    console.log("update_config:", await program.methods.updateConfig(args).accountsPartial({ admin: op.publicKey }).rpc());
  } else console.log("config ok, next round", cfg.nextRoundId.toString());

  writeDeployment({
    cluster: "devnet",
    programId: KING_PROGRAM_ID.toBase58(),
    prizeMint: mint.toBase58(),
    prizeMintDecimals: 6,
    prizeMintLabel: label,
    keeper: op.publicKey.toBase58(),
    keeperUrl: process.env.VITE_KING_KEEPER_URL ?? "http://localhost:8787",
  });
  console.log("wrote", DEPLOYMENT_FILE);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
