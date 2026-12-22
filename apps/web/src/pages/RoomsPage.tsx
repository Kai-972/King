import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, Plus, Search } from "lucide-react";
import { listUiRounds, type UiRoundSummary } from "../data/king";
import { formatTokenAmount } from "../lib/format";

export function RoomsPage() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<UiRoundSummary[]>([]);
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => {
    let active = true;
    void listUiRounds().then((list) => {
      if (active) setRooms(list);
    });
    return () => {
      active = false;
    };
  }, []);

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
          placeholder="Code: V7K4, FULL, EXPIRED, LIVE"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          aria-label="Invite code"
        />
        <button type="submit" className="btn btn-secondary">
          <Search size={16} /> Go
        </button>
      </form>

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
    </div>
  );
}
