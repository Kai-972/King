/**
 * King keeper (docs/ARCHITECTURE.md §8.3).
 *
 * Responsibilities, all permissionless or limited to `tick`:
 *  - lock_and_delegate when a room is full -> setup_seat x N -> open_round (TEE)
 *  - crank fallback: call `tick` as config.keeper if the Hydra crank stalls
 *  - after M90: close_seat x N -> settle_round (commit + undelegate) -> finalize (base)
 *  - play bot seats in prize-0 practice rooms using only public Round state
 *  - HTTP: GET /health, GET /rounds, POST /practice-room, (P1) POST /claim-tx
 *
 * Never log session keys, TEE tokens or plan contents.
 */
import { DEVNET, KING_PROGRAM_ID } from "@king/sdk";

const port = Number(process.env.KEEPER_HTTP_PORT ?? 8787);
console.log(`king keeper scaffold · program ${KING_PROGRAM_ID.toBase58()} · tee ${DEVNET.teeRpc} · port ${port}`);
