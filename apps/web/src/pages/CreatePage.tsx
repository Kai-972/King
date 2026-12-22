import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { createUiRound } from "../data/king";

export function CreatePage() {
  const navigate = useNavigate();
  const [capacity, setCapacity] = useState<4 | 6>(4);
  const [allowBots, setAllowBots] = useState(true);
  const [name, setName] = useState("Friends SOL/USD room");
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { roundId } = await createUiRound({
        capacity,
        allowBots,
        name: name.trim() || "Friends practice room",
      });
      navigate(`/room/${roundId}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="page-stack" style={{ maxWidth: 560, margin: "0 auto" }}>
      <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", marginLeft: -12 }}>
        <ArrowLeft size={16} /> Rooms
      </Link>

      <div>
        <span className="pill pill-muted" style={{ marginBottom: 8 }}>
          Practice default · Free · No prize
        </span>
        <h1 className="page-title">Create room</h1>
        <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
          No paid entry or player deposits. Sponsored funded pools are created separately by the sponsor host.
        </p>
      </div>

      <form onSubmit={handleCreate} className="surface-panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 18 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="section-label" style={{ color: "var(--color-ink)" }}>Room label</span>
          <input
            type="text"
            className="text-input"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="section-label" style={{ color: "var(--color-ink)" }}>Capacity</span>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button
              type="button"
              onClick={() => setCapacity(4)}
              className={`btn${capacity === 4 ? " btn-primary" : " btn-secondary"}`}
            >
              4 seats
            </button>
            <button
              type="button"
              onClick={() => setCapacity(6)}
              className={`btn${capacity === 6 ? " btn-primary" : " btn-secondary"}`}
            >
              6 seats
            </button>
          </div>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            minHeight: 44,
            cursor: "pointer",
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>Fill open seats with labeled bots</div>
            <div className="muted-text" style={{ fontSize: 12 }}>
              Bots use public past marks only. Always labeled as bots.
            </div>
          </div>
          <input
            type="checkbox"
            checked={allowBots}
            onChange={(e) => setAllowBots(e.target.checked)}
            style={{ width: 22, height: 22, accentColor: "#FF6D24" }}
          />
        </label>

        <div className="rule-t" style={{ paddingTop: 12, fontSize: 13 }} >
          <strong>Market:</strong> SOL/USD · fixed single feed · 90 seconds
        </div>

        <button type="submit" className="btn btn-crown" disabled={creating}>
          {creating ? "Creating lobby…" : "Create lobby"}
        </button>
      </form>
    </div>
  );
}
