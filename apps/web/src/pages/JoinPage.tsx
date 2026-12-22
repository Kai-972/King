import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { ArrowLeft, Eye, ShieldCheck } from "lucide-react";
import { getUiRound, isLiveRoundId, joinUiRound, king, type RoundView } from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { avatarIdForAlias, formatTokenAmount, shortAddress } from "../lib/format";
import { Avatar } from "../components/Avatar";

export function JoinPage() {
  const { code = "V7K4" } = useParams();
  if (isLiveRoundId(code)) {
    return <LiveJoinView roundId={code} />;
  }
  return <MockJoinView code={code} />;
}

function LiveJoinView({ roundId }: { roundId: string }) {
  const navigate = useNavigate();
  const liveKing = useLiveKing();
  const { publicKey, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const [round, setRound] = useState<RoundView | null>(null);
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void liveKing
      .getRound(roundId)
      .then((r) => {
        if (active) setRound(r);
      })
      .catch((e: unknown) => {
        if (active) setErrorMsg(e instanceof Error ? e.message : String(e));
      });
    return () => {
      active = false;
    };
  }, [liveKing, roundId]);

  if (!round && errorMsg) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <div className="notice-banner danger" role="alert">
          <span><strong>Could not load live round #{roundId}:</strong> {errorMsg}</span>
        </div>
      </div>
    );
  }

  if (!round) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <p className="muted-text font-mono">Loading live devnet round #{roundId}…</p>
      </div>
    );
  }

  const filledSeats = round.seats.filter((s) => s.wallet !== null).length;
  const alreadySeated = round.seats.some((s) => s.isMe);
  const isFull = filledSeats >= round.capacity;
  const hasPool = round.pool > 0n;

  const handleJoin = async () => {
    setErrorMsg(null);
    if (!connected || !publicKey) {
      setVisible(true);
      return;
    }
    setJoining(true);
    try {
      await liveKing.joinRound(roundId);
      navigate(`/room/${roundId}`);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="page-stack" style={{ maxWidth: 720, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <span className="pill pill-crown">Live · devnet · #{roundId}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-ink">Free entry · no deposits</span>
          {hasPool ? (
            <span className="pill pill-crown">
              {formatTokenAmount(round.pool, round.mint.decimals, 2, 6)} test USDC · no cash value
            </span>
          ) : (
            <span className="pill pill-muted">No prize</span>
          )}
          <span className="pill pill-muted">{round.phase}</span>
        </div>
        <h1 className="page-title">Live round #{roundId}</h1>
        <p className="muted-text" style={{ margin: 0, fontSize: 15 }}>
          {round.market.symbol} · 90 seconds · {filledSeats} of {round.capacity} seats filled · tick precision $0.0001.
        </p>
      </div>

      {round.phase === "voided" && (
        <div className="notice-banner danger" role="alert">
          <span><strong>Round voided:</strong> {round.voidReason ?? "unspecified"}</span>
        </div>
      )}

      <div className="surface-panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="section-label">Roster ({filledSeats}/{round.capacity})</span>
          <span className="font-mono muted-text" style={{ fontSize: 12 }}>
            {Math.max(0, round.capacity - filledSeats)} open
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(152px, 1fr))", gap: 10 }}>
          {round.seats.map((seat, idx) => {
            const occupied = seat.wallet !== null;
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  border: occupied ? "1px solid var(--color-ink)" : "1px dashed var(--color-border-control)",
                  background: occupied ? "var(--color-paper)" : "transparent",
                }}
              >
                {occupied ? (
                  <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={32} isBot={seat.isBot} />
                ) : (
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      border: "1px dashed var(--color-border-control)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)",
                      color: "var(--color-text-secondary)",
                    }}
                  >
                    #{idx + 1}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {occupied ? seat.alias : "Open seat"}
                  </div>
                  <div className="muted-text font-mono" style={{ fontSize: 10.5 }}>
                    {occupied ? (seat.isBot ? "Bot" : shortAddress(seat.wallet)) : "Available"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ borderTop: "1px solid var(--color-border-subtle)", paddingTop: 14, fontSize: 13 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 6 }}>
            <ShieldCheck size={15} /> Same browser required
          </div>
          <p className="muted-text" style={{ margin: 0, lineHeight: 1.5 }}>
            One wallet tx takes your seat and registers a round-scoped session key in this browser&apos;s localStorage.
            Join and play must happen in the same browser.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="notice-banner danger" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {alreadySeated ? (
          <Link to={`/room/${roundId}`} className="btn btn-crown">
            Go to lobby
          </Link>
        ) : (
          round.phase === "open" &&
          !isFull && (
            <button type="button" className="btn btn-crown" disabled={joining} onClick={() => void handleJoin()}>
              {joining
                ? "Waiting for wallet…"
                : connected
                  ? `Join with wallet (${shortAddress(publicKey?.toBase58() ?? null)})`
                  : "Connect wallet to join"}
            </button>
          )
        )}
        <Link to={`/watch/${roundId}`} className="btn btn-secondary">
          <Eye size={16} /> Watch
        </Link>
      </div>
    </div>
  );
}

function MockJoinView({ code }: { code: string }) {
  const navigate = useNavigate();
  const { publicKey, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const [round, setRound] = useState<RoundView | null>(null);
  const [roomCode, setRoomCode] = useState(code);
  const [roomName, setRoomName] = useState("");
  const [status, setStatus] = useState<"open" | "full" | "expired" | "in-progress" | "completed" | "invalid">("open");
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getUiRound(code).then((res) => {
      if (!active) return;
      setRound(res.round);
      setRoomCode(res.code);
      setRoomName(res.name);
      setStatus(res.status);
    });
    return () => {
      active = false;
    };
  }, [code]);

  if (!round) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <p className="muted-text font-mono">Resolving invite {code}…</p>
      </div>
    );
  }

  const filledSeats = round.seats.filter((s) => s.wallet !== null || s.isMe).length;
  const hasPool = round.pool > 0n;

  const handleJoin = async () => {
    setErrorMsg(null);
    if (!connected && !publicKey) {
      setVisible(true);
      return;
    }
    setJoining(true);
    try {
      await joinUiRound(round.roundId);
      navigate(`/room/${round.roundId}`);
    } catch {
      setErrorMsg("Could not join room. Check wallet connection and try again.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="page-stack" style={{ maxWidth: 720, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <span className="pill pill-muted">Solana Devnet · {roomCode}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-ink">Free entry · no deposits</span>
          {hasPool ? (
            <span className="pill pill-crown">
              {formatTokenAmount(round.pool, round.mint.decimals, 0)} test USDC pool · no cash value
            </span>
          ) : (
            <span className="pill pill-muted">Practice · no prize</span>
          )}
          {status !== "open" && <span className="pill pill-pink">{status.replace("-", " ")}</span>}
        </div>
        <h1 className="page-title">{roomName}</h1>
        <p className="muted-text" style={{ margin: 0, fontSize: 15 }}>
          {round.market.symbol} · 90 seconds · {filledSeats} of {round.capacity} seats filled.
        </p>
      </div>

      {status === "invalid" && (
        <div className="notice-banner danger">
          <span>
            <strong>Invite not found.</strong> Code <span className="font-mono">{roomCode}</span> does not match an active room.
          </span>
          <Link to="/rooms" className="btn btn-secondary btn-sm">Browse rooms</Link>
        </div>
      )}
      {status === "expired" && (
        <div className="notice-banner warn">
          <span>
            <strong>Invite expired.</strong> Unfilled rooms expire automatically. Open a fresh room or play practice.
          </span>
          <Link to="/create" className="btn btn-crown btn-sm">Create room</Link>
        </div>
      )}
      {status === "full" && (
        <div className="notice-banner warn">
          <span><strong>This room is full.</strong> You can watch read-only or start solo practice.</span>
        </div>
      )}
      {status === "in-progress" && (
        <div className="notice-banner pink">
          <span><strong>Match already in progress.</strong> Late entry is disabled — watch live or review the replay.</span>
          <Link to={`/watch/${round.roundId}`} className="btn btn-secondary btn-sm">Watch</Link>
        </div>
      )}
      {status === "completed" && (
        <div className="notice-banner">
          <span><strong>Match ended.</strong> View the final result poster or scrub the replay.</span>
          <Link to={`/result/${round.roundId}`} className="btn btn-secondary btn-sm">View Result</Link>
        </div>
      )}

      {status !== "invalid" && (
        <div className="surface-panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="section-label">Roster ({filledSeats}/{round.capacity})</span>
            <span className="font-mono muted-text" style={{ fontSize: 12 }}>
              {Math.max(0, round.capacity - filledSeats)} open
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(152px, 1fr))", gap: 10 }}>
            {round.seats.map((seat, idx) => {
              const occupied = seat.wallet !== null || seat.isMe;
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 12px",
                    border: occupied ? "1px solid var(--color-ink)" : "1px dashed var(--color-border-control)",
                    background: occupied ? "var(--color-paper)" : "transparent",
                  }}
                >
                  {occupied ? (
                    <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={32} isBot={seat.isBot} />
                  ) : (
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        border: "1px dashed var(--color-border-control)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontFamily: "var(--font-mono)",
                        color: "var(--color-text-secondary)",
                      }}
                    >
                      #{idx + 1}
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {occupied ? seat.alias : "Open seat"}
                    </div>
                    <div className="muted-text font-mono" style={{ fontSize: 10.5 }}>
                      {occupied ? (seat.isBot ? "Bot" : shortAddress(seat.wallet)) : "Available"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: "1px solid var(--color-border-subtle)", paddingTop: 14, display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
              <ShieldCheck size={15} /> Wallet &amp; privacy summary
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--color-text-secondary)", lineHeight: 1.55 }}>
              <li><strong style={{ color: "var(--color-ink)" }}>One-tx join:</strong> Takes your seat and registers a round-scoped session key for up to 10 minutes. No withdrawals.</li>
              <li><strong style={{ color: "var(--color-ink)" }}>Private connection:</strong> Allows this device to read your own sealed plan on MagicBlock Private ER.</li>
              <li><strong style={{ color: "var(--color-ink)" }}>Free entry:</strong> Simulated virtual P&amp;L. Devnet test USDC has no cash value.</li>
            </ul>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="notice-banner danger" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {status === "open" && (
          <button type="button" className="btn btn-primary" disabled={joining} onClick={() => void handleJoin()}>
            {joining ? "Joining…" : connected ? `Join with wallet (${shortAddress(publicKey?.toBase58() ?? null)})` : "Join with wallet"}
          </button>
        )}

        {status === "open" && king.isMock && (
          <button
            type="button"
            className="btn btn-crown"
            onClick={async () => {
              await joinUiRound(round.roundId);
              navigate(`/room/${round.roundId}`);
            }}
          >
            Preview lobby (mock)
          </button>
        )}

        {status !== "invalid" && (
          <Link to={`/watch/${round.roundId}`} className="btn btn-secondary">
            <Eye size={16} /> Watch
          </Link>
        )}
        <Link to="/practice" className="btn btn-ghost">Solo practice</Link>
      </div>
    </div>
  );
}
