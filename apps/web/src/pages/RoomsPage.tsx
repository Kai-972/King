import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, Plus, Search } from "lucide-react";
import { listUiRounds, type RoundSummary, type UiRoundSummary } from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { formatTokenAmount } from "../lib/format";

export function RoomsPage() {
  const navigate = useNavigate();
  const liveKing = useLiveKing();
  const [rooms, setRooms] = useState<UiRoundSummary[]>([]);
  const [liveRooms, setLiveRooms] = useState<RoundSummary[]>([]);
  const [keeperStatus, setKeeperStatus] = useState<"loading" | "online" | "offline">("loading");
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => {
    let active = true;
    void listUiRounds().then((list) => {
      if (active) setRooms(list);
    });
    void liveKing
      .listRounds()
      .then((list) => {
        if (!active) return;
        setLiveRooms(list);
        setKeeperStatus("online");
      })
      .catch(() => {
        if (active) setKeeperStatus("offline");
      });
    return () => {
      active = false;
    };
  }, [liveKing]);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (!clean) return;
    navigate(`/join/${clean}`);
  };

  return (
    <div className="page-stack" style={{ maxWidth: 900, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <span className="pill pill-muted" style={{ marginBottom: 8 }}>
            Solana Devnet · Free entry
          </span>
          <h1 className="page-title">Rooms</h1>
        </div>
        <Link to="/create" className="btn btn-crown btn-sm">
          <Plus size={15} /> Create room
        </Link>
      </div>

      <form onSubmit={handleCodeSubmit} style={{ display: "flex", gap: 8, maxWidth: 460 }} aria-label="Join room by code">
        <input
          type="text"
          className="text-input font-mono"
          placeholder="Room ID (e.g. 6) or code (V7K4, FULL, EXPIRED)"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          aria-label="Invite code or round ID"
        />
        <button type="submit" className="btn btn-secondary">
          <Search size={16} /> Go
        </button>
      </form>

      {/* Live devnet rooms from keeper */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <span className="section-label" style={{ color: "var(--color-ink)" }}>
            Live devnet rooms
          </span>
          <span className={`pill${keeperStatus === "online" ? " pill-positive" : " pill-muted"}`}>
            {keeperStatus === "loading" ? "Checking keeper…" : keeperStatus === "online" ? "Keeper online" : "Keeper offline"}
          </span>
        </div>

        {keeperStatus === "offline" && (
          <div className="notice-banner">
            <span className="font-mono" style={{ fontSize: 12 }}>
              Live keeper unreachable at http://localhost:8787. Start it with{" "}
              <strong>pnpm --filter @king/keeper start</strong>, or use the replay/mock rooms below.
            </span>
          </div>
        )}

        {keeperStatus === "online" && liveRooms.length === 0 && (
          <div className="notice-banner">
            <span>No live devnet rooms yet. Start one from Play → Play live.</span>
            <Link to="/" className="btn btn-crown btn-sm">Play live</Link>
          </div>
        )}

        {liveRooms.length > 0 && (
          <div style={{ borderTop: "1px solid var(--color-orange)" }}>
            {liveRooms.map((r) => {
              const targetHref =
                r.phase === "settled" || r.phase === "ended"
                  ? `/result/${r.roundId}`
                  : r.phase === "live" || r.phase === "countdown"
                    ? `/watch/${r.roundId}`
                    : `/room/${r.roundId}`;
              return (
                <div
                  key={r.roundId}
                  className="rule-b"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "16px 4px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="font-display" style={{ fontWeight: 700, fontSize: 19 }}>
                        Round #{r.roundId}
                      </span>
                      <span className="pill pill-crown">Live · devnet</span>
                      <span className="pill pill-muted">{r.phase}</span>
                      {r.botsSeated > 0 && <span className="pill pill-pink">{r.botsSeated} bots</span>}
                    </div>
                    <div className="font-mono muted-text" style={{ fontSize: 11.5 }}>
                      {r.market.symbol} · {r.seatsTaken}/{r.capacity} seats ·{" "}
                      {r.pool > 0n
                        ? `${formatTokenAmount(r.pool, r.mint.decimals, 2, 6)} test USDC · no cash value`
                        : "No prize"}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Link to={`/watch/${r.roundId}`} className="btn btn-ghost btn-sm">
                      <Eye size={14} /> Watch
                    </Link>
                    <Link to={targetHref} className="btn btn-crown btn-sm">
                      {r.phase === "open" ? "Join" : r.phase === "settled" || r.phase === "ended" ? "Result" : "Open"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Mock / recorded rooms */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="section-label">Recorded &amp; preview rooms</span>
        <div style={{ borderTop: "1px solid var(--color-border-control)" }}>
          {rooms.map((r) => (
            <div
              key={r.roundId}
              className="rule-b"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "16px 4px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="font-display" style={{ fontWeight: 700, fontSize: 19 }}>{r.name}</span>
                  <span className="font-mono pill pill-muted">{r.code}</span>
                  {r.isRecorded && <span className="pill pill-ink">Recorded</span>}
                  {r.botsSeated > 0 && <span className="pill pill-pink">Bots</span>}
                </div>
                <div className="font-mono muted-text" style={{ fontSize: 11.5 }}>
                  {r.market.symbol} · {r.seatsTaken}/{r.capacity} seats · Host {r.hostAlias} · {r.region} ·{" "}
                  {r.pool > 0n
                    ? `${formatTokenAmount(r.pool, r.mint.decimals, 0)} test USDC · no cash value`
                    : "Practice · no prize"}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                {r.mode !== "practice" && (
                  <Link to={`/watch/${r.roundId}`} className="btn btn-ghost btn-sm">
                    <Eye size={14} /> Watch
                  </Link>
                )}
                <Link
                  to={r.mode === "replay" ? `/match/${r.roundId}` : r.mode === "practice" ? "/practice" : `/join/${r.code}`}
                  className="btn btn-secondary btn-sm"
                >
                  {r.mode === "replay" ? "Open replay" : r.mode === "practice" ? "Play" : "Join"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
