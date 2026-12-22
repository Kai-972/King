import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, Play } from "lucide-react";
import { getUiRound, leaveUiRound, type RoundView } from "../data/king";
import { avatarIdForAlias, formatTokenAmount, shortAddress } from "../lib/format";
import { Avatar } from "../components/Avatar";

export function LobbyPage() {
  const { id = "invite-v7k4" } = useParams();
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
                <span className="font-mono muted-text" style={{ width: 28, fontSize: 12 }}>
                  #{idx + 1}
                </span>
                {occupied ? (
                  <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={34} isBot={seat.isBot} />
                ) : (
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 0,
                      border: "1px dashed var(--color-border-control)",
                    }}
                  />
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

      {/* Rules & rewards breakdown summary (02 U07) */}
      <div className="notice-banner">
        <span>
          <strong>Rules &amp; split:</strong> Fixed SOL/USD · 90 marks · 30% max time reward (leading exposed &amp; positive) + 70%+ finish pool. Your round session key signs opening &amp; plans only (no withdrawals).
        </span>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-crown" onClick={() => navigate(`/room/${round.roundId}/open`)}>
          <Play size={16} /> Continue to Opening (8s)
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
