import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Check, Lock } from "lucide-react";

export function OpeningPage() {
  const { id = "invite-v7k4" } = useParams();
  const navigate = useNavigate();

  const [secondsLeft, setSecondsLeft] = useState(8);
  const [phase, setPhase] = useState<"opening" | "countdown">("opening");
  const [choice, setChoice] = useState<1 | -1 | null>(null);
  const [savedChoice, setSavedChoice] = useState<1 | -1 | null>(null);
  const [sending, setSending] = useState(false);

  // 8s opening countdown -> 3s lock countdown -> enter arena
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === "opening") {
            setPhase("countdown");
            return 3;
          }
          // Enter live arena (fixture preview)
          navigate(`/match/${id.includes("practice") ? "practice" : "fixture-a"}`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, navigate, id]);

  const submitOpening = async (side: 1 | -1) => {
    if (phase !== "opening") return;
    setChoice(side);
    setSending(true);
    try {
      await new Promise((r) => setTimeout(r, 150));
      setSavedChoice(side);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "var(--color-paper)",
      }}
    >
      <div style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="pill pill-ink">SOL/USD · Fixed market</span>
          <span className="pill pill-muted">Sealed opening</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="font-display tnum" style={{ fontSize: 64, fontWeight: 700, lineHeight: 0.95, letterSpacing: "-0.05em" }}>
            00:0{secondsLeft}
          </div>
          <h1 className="page-title">
            {phase === "opening" ? "Pick your opening side" : "Locked. Starting M0…"}
          </h1>
          <p className="muted-text" style={{ margin: 0, fontSize: 15 }}>
            {phase === "opening"
              ? "Private until the bell at M0. No Flat or Bank order at opening. Missing choice starts Flat."
              : savedChoice === 1
                ? "Opening Long locked privately."
                : savedChoice === -1
                  ? "Opening Short locked privately."
                  : "No opening choice received — you will start Flat."}
          </p>
        </div>

        {phase === "opening" ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <button
              type="button"
              disabled={sending}
              onClick={() => void submitOpening(1)}
              className={`btn${savedChoice === 1 ? " btn-primary" : " btn-secondary"}`}
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 18 }}
            >
              <ArrowUp size={24} />
              <span>Long</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void submitOpening(-1)}
              className={`btn${savedChoice === -1 ? " btn-primary" : " btn-secondary"}`}
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 18 }}
            >
              <ArrowDown size={24} />
              <span>Short</span>
            </button>
          </div>
        ) : (
          <div className="surface-panel" style={{ padding: 20, display: "flex", alignItems: "center", gap: 12 }}>
            <Lock size={22} />
            <div>
              <div style={{ fontWeight: 700 }}>Opening choice sealed</div>
              <div className="muted-text" style={{ fontSize: 13 }}>
                Reading common anchor price on the private validator…
              </div>
            </div>
          </div>
        )}

        <div className="feedback-line" aria-live="polite" style={{ minHeight: 24 }}>
          {sending ? (
            <span className="muted-text">Saving {choice === 1 ? "Long" : "Short"}…</span>
          ) : savedChoice !== null ? (
            <span style={{ color: "var(--color-positive)", display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600 }}>
              <Check size={15} /> Opening choice saved: {savedChoice === 1 ? "Long" : "Short"}
            </span>
          ) : (
            <span className="muted-text">You can change your choice until 00:00.</span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => navigate("/match/fixture-a")}
        >
          Skip timer to arena
        </button>
      </div>
    </div>
  );
}
