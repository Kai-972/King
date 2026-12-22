import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Play, Plus, Users } from "lucide-react";
import {
  buildFixtureRoundView,
  linesFor,
  listUiReceipts,
  listUiRounds,
  type UiReceipt,
  type UiRoundSummary,
} from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { formatTokenAmount } from "../lib/format";
import { BrandMotif, CrownMark } from "../components/Brand";
import { PriceChart } from "../components/PriceChart";

export function PlayPage() {
  const navigate = useNavigate();
  const liveKing = useLiveKing();
  const [rooms, setRooms] = useState<UiRoundSummary[]>([]);
  const [claimable, setClaimable] = useState<UiReceipt | null>(null);
  const [miniMode, setMiniMode] = useState<"setup" | "bank" | "hold">("setup");
  const [liveCreating, setLiveCreating] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const handlePlayLive = async (capacity: 2 | 4) => {
    setLiveError(null);
    setLiveCreating(true);
    try {
      const { roundId } = await liveKing.requestPracticeRoom({ capacity });
      navigate(`/room/${roundId}`);
    } catch (e: unknown) {
      setLiveError(e instanceof Error ? e.message : String(e));
    } finally {
      setLiveCreating(false);
    }
  };

  useEffect(() => {
    let active = true;
    void listUiRounds().then((list) => {
      if (active) setRooms(list);
    });
    void listUiReceipts().then((list) => {
      if (active) setClaimable(list.find((r) => r.status === "claimable") ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  const miniRound = useMemo(() => {
    if (miniMode === "setup") {
      return buildFixtureRoundView({ roundId: "mini", ending: "A", bank: true, mark: 87 });
    }
    if (miniMode === "bank") {
      return buildFixtureRoundView({ roundId: "mini", ending: "A", bank: true, mark: 90 });
    }
    return buildFixtureRoundView({ roundId: "mini", ending: "A", bank: false, mark: 90 });
  }, [miniMode]);

  const miniLines = useMemo(() => {
    if (miniMode !== "setup" || miniRound.priceTicks === null) return [];
    const meIdx = miniRound.seats.findIndex((s) => s.isMe);
    return linesFor(
      { seats: miniRound.seats, priceTicks: miniRound.priceTicks },
      meIdx,
      -1,
      1,
    );
  }, [miniMode, miniRound]);

  return (
    <div className="page-stack" style={{ gap: 48 }}>
      {/* Editorial Broadsheet Hero */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
          gap: 36,
          alignItems: "center",
          paddingBottom: 40,
          borderBottom: "1px solid var(--color-border-subtle)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="pill pill-crown">Solana Devnet · MagicBlock</span>
            <span className="pill pill-muted">Free entry · Test USDC</span>
          </div>

          <div style={{ display: "flex", alignItems: "flex-end", gap: 18 }}>
            <h1 className="hero-title" style={{ flex: 1 }}>
              Trade the
              <br />
              <em>leaderboard.</em>
            </h1>
            <BrandMotif size={76} />
          </div>

          <p
            style={{
              margin: 0,
              fontSize: 16,
              lineHeight: 1.55,
              maxWidth: 460,
              color: "var(--color-text-secondary)",
            }}
          >
            Six traders. One SOL/USD chart. Ninety seconds. Attach{" "}
            <strong style={{ color: "var(--color-ink)" }}>Bank at #1</strong> to lock your score
            the instant you pass into profit.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              disabled={liveCreating}
              onClick={() => void handlePlayLive(4)}
              className="btn btn-crown"
              style={{ boxShadow: "4px 4px 0px var(--color-pink)" }}
            >
              <Play size={15} /> {liveCreating ? "Creating live room…" : "Play live · 4 seats"}
            </button>
            <button
              type="button"
              disabled={liveCreating}
              onClick={() => void handlePlayLive(2)}
              className="btn btn-secondary"
            >
              Play live · 2 seats
            </button>
            <Link to="/learn" className="btn btn-primary">
              Try the finish
            </Link>
            <Link to="/practice" className="btn btn-secondary">
              Practice
            </Link>
          </div>
          {liveError && (
            <div className="notice-banner danger" role="alert">
              <span className="font-mono" style={{ fontSize: 12 }}>
                <strong>Keeper error:</strong> {liveError}
              </span>
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 20,
              fontSize: 12,
              fontFamily: "var(--font-mono)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              paddingTop: 4,
            }}
          >
            <Link
              to="/join/V7K4"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--color-pink)" }}
            >
              <Users size={14} /> Join invite V7K4
            </Link>
            <Link
              to="/create"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--color-ink)" }}
            >
              <Plus size={14} /> Create room
            </Link>
          </div>
        </div>

        {/* Sharp Obsidian Final-3s Interactive Replay */}
        <div
          className="surface-panel"
          style={{
            padding: 18,
            display: "flex",
            flexDirection: "column",
            gap: 14,
            borderColor: "var(--color-border-control)",
            boxShadow: "6px 6px 0px var(--color-surface-muted)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
              paddingBottom: 10,
              borderBottom: "1px solid var(--color-border-subtle)",
            }}
          >
            <span className="pill pill-ink">Replay · Recorded market</span>
            <span className="font-mono" style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>
              {miniMode === "setup"
                ? "00:03 LEFT · SHORT +4¢"
                : miniMode === "bank"
                  ? "BELL A · WON BY 1¢ (+10¢)"
                  : "BELL A · 3RD (+7¢)"}
            </span>
          </div>

          <PriceChart
            tape={miniRound.tape}
            mark={miniRound.mark}
            fromMark={78}
            toMark={90}
            market={miniRound.market}
            lines={miniLines}
            bankStamp={
              miniMode === "bank" ? { mark: 89, priceTicks: 9994, score: 10 } : null
            }
            mini
            summary="Interactive miniature of the final three seconds in recorded fixture Ending A."
          />

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn btn-sm${miniMode === "bank" ? " btn-crown" : " btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setMiniMode("bank")}
            >
              <CrownMark size={13} /> Bank at #1
            </button>
            <button
              type="button"
              className={`btn btn-sm${miniMode === "hold" ? " btn-pink" : " btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setMiniMode("hold")}
            >
              Hold my short
            </button>
            {miniMode !== "setup" && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMiniMode("setup")}
              >
                Reset
              </button>
            )}
          </div>

          <div className="muted-text" style={{ fontSize: 12, lineHeight: 1.45 }}>
            {miniMode === "setup" &&
              "Short rises as SOL drops. Pick Bank at #1 to close automatically at $99.94, or hold to the bell."}
            {miniMode === "bank" &&
              "Banked at M89 ($99.94) for +10¢. When SOL bounced to $99.97 at M90, Mia stayed at +9¢. You won by 1¢."}
            {miniMode === "hold" &&
              "Holding kept your Short open through the M90 bounce to $99.97, giving back 3¢. Mia won at +9¢."}
          </div>
        </div>
      </section>

      {/* Returning-player claimable preview rail (01 §1 priority order) */}
      {claimable && (
        <div className="notice-banner warn">
          <span>
            <strong>Fixture receipt ready (Replay):</strong>{" "}
            {formatTokenAmount(claimable.amount, claimable.mint.decimals)} test USDC · no cash value ({claimable.roundName}).
          </span>
          <Link to={`/rewards/${claimable.roundId}`} className="btn btn-crown btn-sm">
            Review receipt
          </Link>
        </div>
      )}

      {/* Roman-numeral architectural manifesto strip */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 0,
          borderTop: "1px solid var(--color-border-subtle)",
          borderBottom: "1px solid var(--color-border-subtle)",
        }}
      >
        {[
          {
            num: "I.",
            color: "var(--color-orange)",
            title: "Two rails on the tape",
            body: "Orange marks the exact price to take sole #1. Pink marks the next place ahead of you, conditional on current sides.",
          },
          {
            num: "II.",
            color: "var(--color-pink)",
            title: "Three seconds sealed",
            body: "Your live side stays locked. Queue Long, Flat, or Short — with an optional Bank order — privately before each boundary.",
          },
          {
            num: "III.",
            color: "var(--color-ink)",
            title: "Score vs test USDC",
            body: "Banking freezes virtual P&L in cents or ticks. Sponsored prizes settle separately in Devnet test USDC with no cash value.",
          },
        ].map((item, idx) => (
          <div
            key={item.num}
            style={{
              padding: "24px 20px",
              borderRight: idx < 2 ? "1px solid var(--color-border-subtle)" : undefined,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <span
              className="font-display"
              style={{ fontSize: 32, fontWeight: 900, lineHeight: 1, fontStyle: "italic", color: item.color }}
            >
              {item.num}
            </span>
            <h2
              className="font-display"
              style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}
            >
              {item.title}
            </h2>
            <p className="muted-text" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
              {item.body}
            </p>
          </div>
        ))}
      </section>

      {/* Rooms & replay ledger */}
      <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <h2 className="font-display" style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: "-0.025em" }}>
            Current rooms &amp; replay
          </h2>
          <Link
            to="/rooms"
            className="font-mono"
            style={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              color: "var(--color-orange)",
            }}
          >
            All rooms <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ borderTop: "1px solid var(--color-border-control)" }}>
          {rooms.map((r) => {
            const targetHref =
              r.mode === "replay"
                ? `/match/${r.roundId}`
                : r.mode === "practice"
                  ? "/practice"
                  : `/join/${r.code}`;
            return (
              <div
                key={r.roundId}
                className="rule-b"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  padding: "16px 4px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 200 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="font-display" style={{ fontWeight: 700, fontSize: 19 }}>
                      {r.name}
                    </span>
                    {r.isRecorded && <span className="pill pill-muted">Recorded</span>}
                    {r.botsSeated > 0 && <span className="pill pill-pink">Bots</span>}
                    <span className="font-mono muted-text" style={{ fontSize: 11 }}>
                      {r.code}
                    </span>
                  </div>
                  <div className="font-mono muted-text" style={{ fontSize: 11.5 }}>
                    {r.market.symbol} · {r.seatsTaken}/{r.capacity} seats ·{" "}
                    {r.pool > 0n
                      ? `${formatTokenAmount(r.pool, r.mint.decimals, 0)} test USDC · no cash value`
                      : "Practice · no prize"}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {r.mode !== "practice" && (
                    <Link to={`/watch/${r.roundId}`} className="btn btn-ghost btn-sm">
                      Watch
                    </Link>
                  )}
                  <Link
                    to={targetHref}
                    className={`btn btn-sm${r.mode === "replay" ? " btn-crown" : " btn-secondary"}`}
                  >
                    {r.mode === "replay" ? "Open replay" : r.mode === "practice" ? "Play" : "Join"}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
