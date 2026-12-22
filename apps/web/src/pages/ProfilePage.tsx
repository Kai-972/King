import React, { useState } from "react";
import { Check } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { clearLocalHistory } from "../lib/history";
import { loadLocalProfile, saveLocalProfile, shortAddress } from "../lib/format";
import { Avatar } from "../components/Avatar";

export function ProfilePage() {
  const { publicKey } = useWallet();
  const initial = loadLocalProfile();
  const [alias, setAlias] = useState(initial.alias);
  const [avatarId, setAvatarId] = useState(initial.avatarId);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = alias.trim().slice(0, 18) || "Nova";
    setAlias(cleaned);
    saveLocalProfile({ alias: cleaned, avatarId });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
      <div>
        <span className="pill pill-muted" style={{ marginBottom: 8 }}>
          Local profile (stored in this browser)
        </span>
        <h1 className="page-title">Profile</h1>
      </div>

      <form onSubmit={handleSave} className="surface-panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Avatar id={avatarId} alias={alias || "N"} size={64} />
          <div>
            <div className="font-display" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>
              {alias || "Nova"}
            </div>
            <div className="font-mono muted-text" style={{ fontSize: 12, marginTop: 4 }}>
              {publicKey
                ? `Wallet: ${shortAddress(publicKey.toBase58())} (Devnet)`
                : "Guest · no wallet connected"}
            </div>
          </div>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="section-label" style={{ color: "var(--color-ink)" }}>
            Display alias (visible to players in your room)
          </span>
          <input
            type="text"
            className="text-input"
            maxLength={18}
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
          />
        </label>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="section-label" style={{ color: "var(--color-ink)" }}>
            Preset geometric avatar (12 originals)
          </span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 10 }}>
            {Array.from({ length: 12 }, (_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAvatarId(idx)}
                aria-label={`Select avatar ${idx + 1}`}
                aria-pressed={avatarId === idx}
                style={{
                  minHeight: 48,
                  borderRadius: 0,
                  border: avatarId === idx ? "2px solid var(--color-orange)" : "1px solid var(--color-border-subtle)",
                  background: avatarId === idx ? "var(--color-surface-muted)" : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 6,
                }}
              >
                <Avatar id={idx} alias={alias || "N"} size={36} />
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary">
            Save profile
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              clearLocalHistory();
              setSaved(true);
              window.setTimeout(() => setSaved(false), 1800);
            }}
          >
            Clear local practice history
          </button>
          {saved && (
            <span style={{ color: "var(--color-positive)", fontSize: 13, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Check size={14} /> Saved locally
            </span>
          )}
        </div>
      </form>

      <div className="surface-panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="section-label">Arena keyboard shortcuts (desktop)</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, fontFamily: "var(--font-mono)", fontSize: 12 }}>
          <span><strong>[L]</strong> Queue Long</span>
          <span><strong>[F]</strong> Queue Flat</span>
          <span><strong>[S]</strong> Queue Short</span>
          <span><strong>[1]</strong> Bank at #1</span>
          <span><strong>[2]</strong> Bank at next rank</span>
          <span><strong>[C / Esc]</strong> Clear next</span>
        </div>
      </div>
    </div>
  );
}
