import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Check, Loader2, Lock } from "lucide-react";
import { isLiveRoundId, type PlanView, type RoundView } from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";

export function OpeningPage() {
  const { id = "invite-v7k4" } = useParams();
  if (isLiveRoundId(id)) {
    return <LiveOpeningView roundId={id} />;
  }
  return <MockOpeningView id={id} />;
}

/** Live devnet opening: connects to TEE with round session key, counts down to round.openingDeadline (12 s). */
function LiveOpeningView({ roundId }: { roundId: string }) {
  const navigate = useNavigate();
  const liveKing = useLiveKing();

  const [round, setRound] = useState<RoundView | null>(null);
  const [plan, setPlan] = useState<PlanView | null>(null);
  const [connError, setConnError] = useState<string | null>(null);
  const [ackMsg, setAckMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pendingSide, setPendingSide] = useState<1 | -1 | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const sessionRef = React.useRef<{ submitOpening: (s: 1 | -1) => Promise<{ ok: true } | { ok: false; reason: string }>; close: () => void } | null>(null);

  useEffect(() => {
    const tick = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 250);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubRound: (() => void) | null = null;
    let unsubPlan: (() => void) | null = null;
    let closeSession: (() => void) | null = null;

    void liveKing
      .connectLive(roundId)
      .then((live) => {
        if (!active) {
          live.close();
          return;
        }
        sessionRef.current = live;
        closeSession = () => live.close();
        unsubRound = live.onRound((r) => {
          if (!active) return;
          setRound(r);
          if (r.phase === "live" || r.phase === "countdown") {
            navigate(`/match/${roundId}`, { replace: true });
          } else if (r.phase === "ended" || r.phase === "settled") {
            navigate(`/result/${roundId}`, { replace: true });
          }
        });
        unsubPlan = live.onPlan((p) => {
          if (active) setPlan(p);
        });
      })
      .catch((e: unknown) => {
        if (active) setConnError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      active = false;
      unsubRound?.();
      unsubPlan?.();
      closeSession?.();
      sessionRef.current = null;
    };
  }, [liveKing, roundId, navigate]);

  const submitOpening = async (side: 1 | -1) => {
    const s = sessionRef.current;
    if (!s || sending) return;
    setPendingSide(side);
    setSending(true);
    setAckMsg(null);
    try {
      const ack = await s.submitOpening(side);
      if (ack.ok) {
        setAckMsg(`Opening choice saved: ${side === 1 ? "Long" : "Short"}`);
      } else {
        setAckMsg(`Rejected: ${ack.reason}`);
      }
    } catch (e: unknown) {
      setAckMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const deadline = round?.openingDeadline ?? null;
  const secondsLeft = deadline !== null ? Math.max(0, Math.ceil(deadline - nowSec)) : null;
  const savedSide = plan?.openingSide ?? null;
  const isVoided = round?.phase === "voided";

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
      <div style={{ width: "100%", maxWidth: 480, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-crown">Live · devnet · #{roundId}</span>
          <span className="pill pill-muted">Sealed opening · 12 s</span>
        </div>

        {connError && (
          <div className="notice-banner danger" role="alert">
            <div>
              <strong>Could not connect to Private ER:</strong> {connError}
              <div style={{ marginTop: 6, fontSize: 12 }}>
                Join and play must happen in the same browser (session key stored in localStorage).
              </div>
              <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                <Link to={`/room/${roundId}`} className="btn btn-secondary btn-sm">Back to lobby</Link>
                <Link to={`/watch/${roundId}`} className="btn btn-ghost btn-sm">Watch</Link>
              </div>
            </div>
          </div>
        )}

        {isVoided && (
          <div className="notice-banner danger" role="alert">
            <span><strong>Round voided:</strong> {round?.voidReason ?? "unspecified"}</span>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="font-display tnum" style={{ fontSize: 64, fontWeight: 900, lineHeight: 0.95, letterSpacing: "-0.04em" }}>
            {secondsLeft !== null ? `00:${String(secondsLeft).padStart(2, "0")}` : round ? "00:12" : "Sync…"}
          </div>
          <h1 className="page-title">
            {isVoided ? "Round voided" : "Pick your opening side"}
          </h1>
          <p className="muted-text" style={{ margin: 0, fontSize: 15 }}>
            12 s opening window on SOL/USD. Sealed on MagicBlock Private ER until M0. No Flat or Bank order at opening; missing choice starts Flat.
          </p>
        </div>

        {!isVoided && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <button
              type="button"
              disabled={sending || !sessionRef.current || (round !== null && round.phase !== "opening")}
              onClick={() => void submitOpening(1)}
              className={`btn${savedSide === 1 ? " btn-crown" : " btn-secondary"}`}
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 16 }}
            >
              <ArrowUp size={24} />
              <span>Long</span>
            </button>
            <button
              type="button"
              disabled={sending || !sessionRef.current || (round !== null && round.phase !== "opening")}
              onClick={() => void submitOpening(-1)}
              className={`btn${savedSide === -1 ? " btn-crown" : " btn-secondary"}`}
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 16 }}
            >
              <ArrowDown size={24} />
              <span>Short</span>
            </button>
          </div>
        )}

        <div className="feedback-line" aria-live="polite" style={{ minHeight: 24 }}>
          {sending ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Loader2 size={14} className="spin" /> Sending {pendingSide === 1 ? "Long" : "Short"} to TEE…
            </span>
          ) : savedSide !== null ? (
            <span style={{ color: "var(--color-positive)", display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Check size={15} /> Opening choice saved: {savedSide === 1 ? "Long" : "Short"}
            </span>
          ) : ackMsg ? (
            <span style={{ color: "var(--color-negative)" }}>{ackMsg}</span>
          ) : (
            <span className="muted-text">Signed by your round session key (no wallet popup).</span>
          )}
        </div>
      </div>
    </div>
  );
}

function MockOpeningView({ id }: { id: string }) {
  const navigate = useNavigate();

  const [secondsLeft, setSecondsLeft] = useState(12);
  const [phase, setPhase] = useState<"opening" | "countdown">("opening");
  const [choice, setChoice] = useState<1 | -1 | null>(null);
  const [savedChoice, setSavedChoice] = useState<1 | -1 | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === "opening") {
            setPhase("countdown");
            return 3;
          }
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
          <span className="pill pill-muted">Sealed opening · 12 s</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="font-display tnum" style={{ fontSize: 64, fontWeight: 900, lineHeight: 0.95, letterSpacing: "-0.04em" }}>
            00:{String(secondsLeft).padStart(2, "0")}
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
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 16 }}
            >
              <ArrowUp size={24} />
              <span>Long</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void submitOpening(-1)}
              className={`btn${savedChoice === -1 ? " btn-primary" : " btn-secondary"}`}
              style={{ height: 84, flexDirection: "column", gap: 6, fontSize: 16 }}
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

        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate("/match/fixture-a")}>
          Skip timer to arena
        </button>
      </div>
    </div>
  );
}
