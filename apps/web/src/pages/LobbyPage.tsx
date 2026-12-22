import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { ArrowLeft, Check, Copy, Eye, Loader2, Play } from "lucide-react";
import { getUiRound, isLiveRoundId, leaveUiRound, type RoundView } from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { avatarIdForAlias, formatTokenAmount, shortAddress } from "../lib/format";
import { Avatar } from "../components/Avatar";

export function LobbyPage() {
  const { id = "invite-v7k4" } = useParams();
  if (isLiveRoundId(id)) {
    return <LiveLobbyView roundId={id} />;
  }
  return <MockLobbyView id={id} />;
}

/** Live devnet lobby: joinRound (wallet popup #1) + poll getRound every 500ms until opening on TEE. */
function LiveLobbyView({ roundId }: { roundId: string }) {
  const navigate = useNavigate();
  const liveKing = useLiveKing();
  const { publicKey, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const [round, setRound] = useState<RoundView | null>(null);
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | null = null;

    const poll = async () => {
      try {
        const r = await liveKing.getRound(roundId);
        if (!active) return;
        setRound(r);
        setErrorMsg(null);
        if (r.phase === "opening" && r.layer === "tee") {
          navigate(`/room/${roundId}/open`, { replace: true });
          return;
        }
        if (r.phase === "countdown" || r.phase === "live") {
          navigate(`/match/${roundId}`, { replace: true });
          return;
        }
        if (r.phase === "ended" || r.phase === "settled") {
          navigate(`/result/${roundId}`, { replace: true });
          return;
        }
      } catch (e: unknown) {
        if (active) setErrorMsg(e instanceof Error ? e.message : String(e));
      }
      if (active) {
        timer = window.setTimeout(() => void poll(), 500);
      }
    };

    void poll();
    return () => {
      active = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [liveKing, roundId, navigate]);

  const handleJoin = async () => {
    setErrorMsg(null);
    if (!connected || !publicKey) {
      setVisible(true);
      return;
    }
    setJoining(true);
    try {
      await liveKing.joinRound(roundId);
      const fresh = await liveKing.getRound(roundId);
      setRound(fresh);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setJoining(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/room/${roundId}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  if (!round) {
    return (
      <div className="page-stack" style={{ maxWidth: 720, margin: "0 auto" }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        {errorMsg ? (
          <div className="notice-banner danger" role="alert">
            <span><strong>Error loading round #{roundId}:</strong> {errorMsg}</span>
          </div>
        ) : (
          <p className="muted-text font-mono">Loading live devnet lobby #{roundId}…</p>
        )}
      </div>
    );
  }

  const filledSeats = round.seats.filter((s) => s.wallet !== null).length;
  const isMeSeated = round.seats.some((s) => s.isMe);

  return (
    <div className="page-stack" style={{ maxWidth: 720, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <div style={{ display: "flex", gap: 8 }}>
          <span className="pill pill-crown">Live · devnet</span>
          <span className="pill pill-muted">#{roundId} · {round.phase}</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          {isMeSeated && (
            <span className="pill pill-positive" style={{ marginBottom: 8 }}>
              <Check size={12} /> Seated · session key stored in this browser
            </span>
          )}
          <h1 className="page-title">Live round #{roundId}</h1>
          <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
            {round.market.symbol} · {filledSeats}/{round.capacity} seats ·{" "}
            {round.pool > 0n
              ? `${formatTokenAmount(round.pool, round.mint.decimals, 2, 6)} test USDC · no cash value`
              : "No prize"}
          </p>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void copyInvite()}>
          <Copy size={14} /> {copied ? "Link copied" : "Share room"}
        </button>
      </div>

      {round.phase === "voided" && (
        <div className="notice-banner danger" role="alert">
          <span>
            <strong>Round voided:</strong> {round.voidReason ?? "unspecified"}
          </span>
        </div>
      )}

      {round.phase === "locked" && (
        <div className="notice-banner warn">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Loader2 size={15} className="spin" />
            Delegating round &amp; private plans to MagicBlock Private ER (TEE)… Opening (12 s) starts automatically.
          </span>
        </div>
      )}

      <div className="surface-panel" style={{ padding: 18 }}>
        {round.seats.map((seat, idx) => {
          const occupied = seat.wallet !== null;
          return (
            <div
              key={idx}
              className={idx < round.seats.length - 1 ? "rule-b" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "11px 0",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="font-mono muted-text" style={{ width: 28, fontSize: 12 }}>#{idx + 1}</span>
                {occupied ? (
                  <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={34} isBot={seat.isBot} />
                ) : (
                  <div style={{ width: 34, height: 34, border: "1px dashed var(--color-border-control)" }} />
                )}
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                    {occupied ? seat.alias : "Waiting for player…"}
                    {seat.isMe && <span className="pill pill-ink" style={{ fontSize: 10, padding: "1px 6px" }}>You</span>}
                    {seat.isBot && <span className="pill pill-pink" style={{ fontSize: 10, padding: "1px 6px" }}>Bot</span>}
                  </div>
                  <div className="muted-text font-mono" style={{ fontSize: 11 }}>
                    {occupied ? shortAddress(seat.wallet) : "Open"}
                  </div>
                </div>
              </div>
              <span className={`pill${occupied ? " pill-positive" : " pill-muted"}`}>
                {occupied ? "Seated" : "Open"}
              </span>
            </div>
          );
        })}
      </div>

      <div className="notice-banner">
        <span>
          <strong>Join and play in the same browser.</strong> Your round-scoped session key is stored per round in localStorage so opening (12 s) and in-match edits need no wallet popups.
        </span>
      </div>

      {errorMsg && (
        <div className="notice-banner danger" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Leave seat intentionally hidden on live rooms (not wired in hackathon build) */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {!isMeSeated && round.phase === "open" && filledSeats < round.capacity && (
          <button type="button" className="btn btn-crown" disabled={joining} onClick={() => void handleJoin()}>
            {joining
              ? "Confirm in wallet…"
              : connected
                ? `Join with wallet (${shortAddress(publicKey?.toBase58() ?? null)})`
                : "Connect wallet & Join"}
          </button>
        )}
        {isMeSeated && round.phase === "open" && (
          <span className="font-mono muted-text" style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Loader2 size={14} className="spin" /> Waiting for keeper to lock &amp; delegate to TEE…
          </span>
        )}
        <Link to={`/watch/${roundId}`} className="btn btn-secondary btn-sm">
          <Eye size={14} /> Watch
        </Link>
      </div>
    </div>
  );
}

function MockLobbyView({ id }: { id: string }) {
  const navigate = useNavigate();
  const [round, setRound] = useState<RoundView | null>(null);
  const [roomCode, setRoomCode] = useState("V7K4");
  const [roomName, setRoomName] = useState("Match lobby");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void getUiRound(id).then((res) => {
      if (!active) return;
      setRound(res.round);
      setRoomCode(res.code);
      setRoomName(res.name);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (!round) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <p className="muted-text font-mono">Loading lobby…</p>
      </div>
    );
  }

  const filledSeats = round.seats.filter((s) => s.wallet !== null || s.isMe).length;
  const inviteUrl = `${window.location.origin}/join/${roomCode}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="page-stack" style={{ maxWidth: 720, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <span className="pill pill-muted">Lobby · {roomCode}</span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <span className="pill pill-positive" style={{ marginBottom: 8 }}>
            <Check size={12} /> Session key ready · one-tx join complete
          </span>
          <h1 className="page-title">{roomName}</h1>
          <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
            {round.market.symbol} · {filledSeats}/{round.capacity} seats ready ·{" "}
            {round.pool > 0n
              ? `${formatTokenAmount(round.pool, round.mint.decimals, 0)} test USDC · no cash value`
              : "Practice · no prize"}
          </p>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void copyInvite()}>
          <Copy size={14} /> {copied ? "Invite copied" : "Share invite"}
        </button>
      </div>

      <div className="surface-panel" style={{ padding: 18 }}>
        {round.seats.map((seat, idx) => {
          const occupied = seat.wallet !== null || seat.isMe;
          return (
            <div
              key={idx}
              className={idx < round.seats.length - 1 ? "rule-b" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "11px 0",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="font-mono muted-text" style={{ width: 28, fontSize: 12 }}>#{idx + 1}</span>
                {occupied ? (
                  <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={34} isBot={seat.isBot} />
                ) : (
                  <div style={{ width: 34, height: 34, border: "1px dashed var(--color-border-control)" }} />
                )}
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                    {occupied ? seat.alias : "Waiting for player…"}
                    {seat.isMe && <span className="pill pill-ink" style={{ fontSize: 10, padding: "1px 6px" }}>You</span>}
                    {seat.isBot && <span className="pill pill-pink" style={{ fontSize: 10, padding: "1px 6px" }}>Bot</span>}
                  </div>
                  <div className="muted-text font-mono" style={{ fontSize: 11 }}>
                    {occupied ? shortAddress(seat.wallet) : "Open"}
                  </div>
                </div>
              </div>
              <span className={`pill${occupied ? " pill-positive" : " pill-muted"}`}>
                {occupied ? "Ready" : "Open"}
              </span>
            </div>
          );
        })}
      </div>

      <div className="notice-banner">
        <span>
          <strong>Rules &amp; split:</strong> Fixed SOL/USD · 90 marks · 30% max time reward (leading exposed &amp; positive) + 70%+ finish pool. Your round session key signs opening &amp; plans only (no withdrawals).
        </span>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-crown" onClick={() => navigate(`/room/${round.roundId}/open`)}>
          <Play size={16} /> Continue to Opening (12 s)
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={async () => {
            await leaveUiRound(round.roundId);
            navigate("/rooms");
          }}
        >
          Leave seat
        </button>
      </div>
    </div>
  );
}
