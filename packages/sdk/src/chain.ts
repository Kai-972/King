/**
 * Low-level King chain access shared by the keeper, scripts and the browser client.
 * Routing rule: Round/SeatPlan owned by the Delegation Program on base => read/write on the TEE.
 */
import { AnchorProvider, BN, Program, type Wallet } from "@coral-xyz/anchor";
import {
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
  getAuthToken,
  permissionPdaFromAccount,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import nacl from "tweetnacl";
import idl from "./idl/king.json";
import type { King } from "./idl/king";
import { DELEGATION_PROGRAM_ID, DEVNET, KING_PROGRAM_ID, SEEDS, type ClusterConfig } from "./constants";

export type KingProgram = Program<King>;

// ---------- PDAs ----------
const u64le = (n: number | bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
};
export const configPda = () => PublicKey.findProgramAddressSync([SEEDS.config], KING_PROGRAM_ID)[0];
export const roundPda = (roundId: number | bigint) =>
  PublicKey.findProgramAddressSync([SEEDS.round, u64le(roundId)], KING_PROGRAM_ID)[0];
export const planPda = (round: PublicKey, seat: number) =>
  PublicKey.findProgramAddressSync([SEEDS.plan, round.toBuffer(), Buffer.from([seat])], KING_PROGRAM_ID)[0];
export const vaultAuthorityPda = (round: PublicKey) =>
  PublicKey.findProgramAddressSync([SEEDS.vault, round.toBuffer()], KING_PROGRAM_ID)[0];
export const vaultAta = (mint: PublicKey, round: PublicKey) =>
  getAssociatedTokenAddressSync(mint, vaultAuthorityPda(round), true);
export const permissionPda = (plan: PublicKey) => permissionPdaFromAccount(plan);

// ---------- programs / connections ----------
/** Minimal wallet over a Keypair (keeper, bots, session keys). */
export function keypairWallet(kp: Keypair): Wallet {
  return {
    publicKey: kp.publicKey,
    payer: kp,
    signTransaction: async (tx: any) => {
      if (tx instanceof Transaction) tx.partialSign(kp);
      else tx.sign([kp]);
      return tx;
    },
    signAllTransactions: async (txs: any[]) => {
      for (const tx of txs) tx instanceof Transaction ? tx.partialSign(kp) : tx.sign([kp]);
      return txs;
    },
  } as Wallet;
}

export function programFor(connection: Connection, wallet: Wallet): KingProgram {
  const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed", preflightCommitment: "confirmed" });
  return new Program<King>(idl as King, provider);
}

/** Read-only program (decoding, base or TEE reads) without a signer. */
export function readProgram(connection: Connection): KingProgram {
  return programFor(connection, keypairWallet(Keypair.generate()));
}

export interface TeeAuth {
  url: string;
  wsUrl: string;
  token: string;
  expiresAt: number;
}

/** TEE auth token for a keypair (session key, bot, keeper). Wallets use getAuthToken with signMessage. */
export async function teeAuthForKeypair(kp: Keypair, cluster: ClusterConfig = DEVNET): Promise<TeeAuth> {
  const { token, expiresAt } = await getAuthToken(cluster.teeRpc, kp.publicKey, async (msg) =>
    nacl.sign.detached(msg, kp.secretKey),
  );
  return { token, expiresAt, url: `${cluster.teeRpc}?token=${token}`, wsUrl: `${cluster.teeWs}?token=${token}` };
}

export function teeConnection(auth: TeeAuth | null, cluster: ClusterConfig = DEVNET): Connection {
  return auth
    ? new Connection(auth.url, { commitment: "confirmed", wsEndpoint: auth.wsUrl })
    : new Connection(cluster.teeRpc, { commitment: "confirmed", wsEndpoint: cluster.teeWs });
}

export function baseConnection(cluster: ClusterConfig = DEVNET): Connection {
  return new Connection(cluster.baseRpc, { commitment: "confirmed", wsEndpoint: cluster.baseWs });
}

/** Sign with keypairs and send with preflight ON (on the ER preflight surfaces execution errors). */
export async function sendIxs(
  connection: Connection,
  ixs: TransactionInstruction[],
  signers: Keypair[],
  feePayer = signers[0]!.publicKey,
): Promise<string> {
  const tx = new Transaction().add(...ixs);
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = feePayer;
  tx.sign(...signers);
  const sig = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false, preflightCommitment: "confirmed" });
  await confirmByPolling(connection, sig, lastValidBlockHeight);
  return sig;
}

/** Confirm via getSignatureStatuses polling (no websocket; MagicBlock RPC ws can 522). */
export async function confirmByPolling(connection: Connection, sig: string, lastValidBlockHeight: number, timeoutMs = 60_000) {
  const t0 = Date.now();
  for (;;) {
    const { value } = await connection.getSignatureStatuses([sig]);
    const st = value[0];
    if (st?.err) throw new Error(`tx ${sig} failed: ${JSON.stringify(st.err)}`);
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return;
    if (Date.now() - t0 > timeoutMs) throw new Error(`tx ${sig} not confirmed in ${timeoutMs} ms`);
    if (Date.now() - t0 > 5_000 && (await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) throw new Error(`tx ${sig} expired`);
    await new Promise((r) => setTimeout(r, 400));
  }
}

// ---------- reads ----------
export type RoundAccount = Awaited<ReturnType<KingProgram["account"]["round"]["fetch"]>>;
export type PlanAccount = Awaited<ReturnType<KingProgram["account"]["seatPlan"]["fetch"]>>;

export async function isDelegated(base: Connection, account: PublicKey): Promise<boolean> {
  const info = await base.getAccountInfo(account, "confirmed");
  return !!info && info.owner.equals(DELEGATION_PROGRAM_ID);
}

/** Fetch a Round from wherever it currently lives. */
export async function fetchRound(
  base: Connection,
  tee: Connection,
  round: PublicKey,
): Promise<{ layer: "base" | "tee"; account: RoundAccount } | null> {
  const info = await base.getAccountInfo(round, "confirmed");
  if (!info) return null;
  const delegated = info.owner.equals(DELEGATION_PROGRAM_ID);
  const program = readProgram(delegated ? tee : base);
  const data = delegated ? (await tee.getAccountInfo(round, "confirmed"))?.data : info.data;
  if (!data) return null;
  return { layer: delegated ? "tee" : "base", account: program.coder.accounts.decode("round", data) };
}

export function decodeRound(data: Buffer): RoundAccount {
  return readProgram(baseConnection()).coder.accounts.decode("round", data);
}
export function decodePlan(data: Buffer): PlanAccount {
  return readProgram(baseConnection()).coder.accounts.decode("seatPlan", data);
}

export const phaseName = (p: object): string => Object.keys(p)[0] ?? "unknown";

/** Poll until `check` passes (bounded). */
export async function waitFor(check: () => Promise<boolean>, label: string, timeoutMs = 60_000, everyMs = 750) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await check().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, everyMs));
  }
  throw new Error(`timeout waiting for ${label}`);
}

// ---------- instruction builders ----------
export const ix = {
  createRound: (p: KingProgram, a: { host: PublicKey; mint: PublicKey; hostToken: PublicKey; roundId: number | bigint; capacity: number; pool: bigint }) => {
    const round = roundPda(a.roundId);
    return p.methods
      .createRound(a.capacity, new BN(a.pool.toString()))
      .accountsPartial({ host: a.host, config: configPda(), round, vaultAuthority: vaultAuthorityPda(round), mint: a.mint, vault: vaultAta(a.mint, round), hostTokenAccount: a.hostToken })
      .instruction();
  },
  joinRound: (p: KingProgram, a: { wallet: PublicKey; round: PublicKey; seat: number; sessionKey: PublicKey }) =>
    p.methods
      .joinRound(a.seat, a.sessionKey)
      .accountsPartial({ wallet: a.wallet, round: a.round, plan: planPda(a.round, a.seat), sessionKey: a.sessionKey })
      .instruction(),
  lockRound: (p: KingProgram, round: PublicKey) => p.methods.lockRound().accountsPartial({ round }).instruction(),
  delegatePlan: (p: KingProgram, a: { payer: PublicKey; round: PublicKey; seat: number }) => {
    const plan = planPda(a.round, a.seat);
    return p.methods
      .delegatePlan(a.seat)
      .accountsPartial({
        payer: a.payer, config: configPda(), round: a.round, plan,
        bufferPlan: delegateBufferPdaFromDelegatedAccountAndOwnerProgram(plan, KING_PROGRAM_ID),
        delegationRecordPlan: delegationRecordPdaFromDelegatedAccount(plan),
        delegationMetadataPlan: delegationMetadataPdaFromDelegatedAccount(plan),
      })
      .instruction();
  },
  delegateRound: (p: KingProgram, a: { payer: PublicKey; roundId: number | bigint }) => {
    const round = roundPda(a.roundId);
    return p.methods
      .delegateRound(new BN(a.roundId.toString()))
      .accountsPartial({
        payer: a.payer, config: configPda(), round,
        bufferRound: delegateBufferPdaFromDelegatedAccountAndOwnerProgram(round, KING_PROGRAM_ID),
        delegationRecordRound: delegationRecordPdaFromDelegatedAccount(round),
        delegationMetadataRound: delegationMetadataPdaFromDelegatedAccount(round),
      })
      .instruction();
  },
  initPermission: (p: KingProgram, a: { payer: PublicKey; round: PublicKey; seat: number }) => {
    const plan = planPda(a.round, a.seat);
    return p.methods.initPermission(a.seat).accountsPartial({ payer: a.payer, round: a.round, plan, permission: permissionPda(plan) }).instruction();
  },
  startRound: (p: KingProgram, round: PublicKey) => p.methods.startRound().accountsPartial({ round }).instruction(),
  submitOpening: (p: KingProgram, a: { sessionKey: PublicKey; round: PublicKey; seat: number; side: 1 | -1 }) =>
    p.methods.submitOpening(a.seat, a.side).accountsPartial({ sessionKey: a.sessionKey, round: a.round, plan: planPda(a.round, a.seat) }).instruction(),
  submitPlan: (p: KingProgram, a: { sessionKey: PublicKey; round: PublicKey; seat: number; boundary: number; side: number; target: number; revision: number; seenExitGen: number }) =>
    p.methods
      .submitPlan(a.seat, a.boundary, a.side, a.target, a.revision, a.seenExitGen)
      .accountsPartial({ sessionKey: a.sessionKey, round: a.round, plan: planPda(a.round, a.seat) })
      .instruction(),
  tick: (p: KingProgram, a: { keeper: PublicKey; round: PublicKey; feed: PublicKey; seats: number }) =>
    p.methods
      .tick()
      .accountsPartial({ keeper: a.keeper, round: a.round, priceFeed: a.feed })
      .remainingAccounts(Array.from({ length: a.seats }, (_, s) => ({ pubkey: planPda(a.round, s), isSigner: false, isWritable: true })))
      .instruction(),
  closePermission: (p: KingProgram, a: { payer: PublicKey; round: PublicKey; seat: number }) => {
    const plan = planPda(a.round, a.seat);
    return p.methods.closePermission(a.seat).accountsPartial({ payer: a.payer, round: a.round, plan, permission: permissionPda(plan) }).instruction();
  },
  settleRound: (p: KingProgram, a: { payer: PublicKey; round: PublicKey; seats: number }) =>
    p.methods
      .settleRound()
      .accountsPartial({ payer: a.payer, round: a.round })
      .remainingAccounts(Array.from({ length: a.seats }, (_, s) => ({ pubkey: planPda(a.round, s), isSigner: false, isWritable: true })))
      .instruction(),
  claim: (p: KingProgram, a: { wallet: PublicKey; round: PublicKey; mint: PublicKey; seat: number }) =>
    p.methods
      .claim(a.seat)
      .accountsPartial({
        wallet: a.wallet, round: a.round, vaultAuthority: vaultAuthorityPda(a.round), mint: a.mint,
        vault: vaultAta(a.mint, a.round), walletTokenAccount: getAssociatedTokenAddressSync(a.mint, a.wallet),
      })
      .instruction(),
};
