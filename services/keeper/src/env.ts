import { Keypair, PublicKey } from "@solana/web3.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const KEYS = resolve(ROOT, ".keys");
/** Public deployment addresses (no secrets), consumed by the sdk and the web app. */
export const DEPLOYMENT_FILE = resolve(ROOT, "packages/sdk/src/deployment.json");

export function loadKeypair(path: string): Keypair {
  const p = path.startsWith("~") ? path.replace("~", homedir()) : resolve(ROOT, path);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(p, "utf8"))));
}

export function loadOrCreateKeypair(name: string): Keypair {
  const p = resolve(KEYS, name);
  if (existsSync(p)) return loadKeypair(p);
  mkdirSync(dirname(p), { recursive: true });
  const kp = Keypair.generate();
  writeFileSync(p, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
  return kp;
}

/** Admin = keeper = default host on devnet (the deployer wallet). */
export const operator = () => loadKeypair(process.env.KEEPER_KEYPAIR ?? "~/.config/solana/id.json");

export interface Deployment {
  cluster: "devnet";
  programId: string;
  prizeMint: string;
  prizeMintDecimals: number;
  prizeMintLabel: string;
  keeper: string;
  keeperUrl: string;
}

export function readDeployment(): Deployment {
  return JSON.parse(readFileSync(DEPLOYMENT_FILE, "utf8"));
}
export function writeDeployment(d: Deployment) {
  writeFileSync(DEPLOYMENT_FILE, JSON.stringify(d, null, 2) + "\n");
}
export const pk = (s: string) => new PublicKey(s);
