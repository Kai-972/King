# tests · integration (backend)

- `magicsvm/`: Rust crate running the program in MagicSVM (base + ER in-process): auth, lifecycle,
  Hydra trigger via the `hydra_ephemeral.so` fixture, permission-gated reads. Run with `cargo +stable test`.
- `devnet/`: scripted E2E against devnet + devnet-tee. Record signatures in `docs/PROGRESS.md`.

Unit-level golden tests live next to the code: `programs/king/src/rules.rs` (cargo test) and
`packages/engine/test` (vitest), both reading `packages/engine/fixtures/canonical-round.json`.
