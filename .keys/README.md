# .keys (gitignored)

Local devnet keypairs only. Nothing in here except this README is committed.

| File | Purpose |
|---|---|
| `king-program.json` | Program upgrade keypair backup (copy of `target/deploy/king-keypair.json`). Losing it changes the program ID |
| `keeper.json` | Keeper signer: lifecycle txs, crank fallback, fee payer (P1) |
| `sponsor.json` | Holds test USDC and funds sponsored rounds |
| `bots/*.json` | Bot session keys for practice rooms (optional, the keeper can generate per round) |
