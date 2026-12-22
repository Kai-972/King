import { PublicKey } from "@solana/web3.js";

/** Program ID from target/deploy/king-keypair.json (backup in .keys/). */
export const KING_PROGRAM_ID = new PublicKey("DCcEuERjf2NNZMECGnzpQ74sjAZWerdA4vBh5ANxtT1e");

export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
export const PERMISSION_PROGRAM_ID = new PublicKey("ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1");
export const PRICING_ORACLE_PROGRAM_ID = new PublicKey("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
export const HYDRA_EPHEMERAL_PROGRAM_ID = new PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
export const MAGIC_PROGRAM_ID = new PublicKey("Magic11111111111111111111111111111111111111");
export const MAGIC_CONTEXT_ID = new PublicKey("MagicContext1111111111111111111111111111111");

export interface ClusterConfig {
  baseRpc: string;
  baseWs: string;
  teeRpc: string;
  teeWs: string;
  teeValidator: PublicKey;
  router: string;
  solUsdFeed: PublicKey;
  explorerCluster: "devnet";
}

/** Measured live on 2026-12-22 (docs/ARCHITECTURE.md §6). Re-check before deploy. */
export const DEVNET: ClusterConfig = {
  baseRpc: "https://rpc.magicblock.app/devnet",
  baseWs: "wss://rpc.magicblock.app/devnet",
  teeRpc: "https://devnet-tee.magicblock.app",
  teeWs: "wss://devnet-tee.magicblock.app",
  teeValidator: new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo"),
  router: "https://devnet-router.magicblock.app/",
  solUsdFeed: new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"),
  explorerCluster: "devnet",
};

export const SEEDS = {
  config: Buffer.from("config"),
  round: Buffer.from("round"),
  plan: Buffer.from("plan"),
  vault: Buffer.from("vault"),
} as const;
