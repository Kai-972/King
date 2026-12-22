import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Eye,
  Loader2,
  Lock,
  Minus,
  PauseCircle,
  WifiOff,
  X,
} from "lucide-react";
import {
  competitionRanks,
  linesFor,
  threatsToLeader,
  type Line,
  type PlanView,
  type Rank,
  type RoundView,
  type Side,
} from "../data/king";
import {
  avatarIdForAlias,
  formatCountdown,
  formatPrice,
  formatTokenAmount,
  formatVirtualPnl,
  sideArrow,
  sideLabel,
} from "../lib/format";
import { Avatar } from "./Avatar";
import { CrownMark } from "./Brand";
import { PriceChart, type BankStampData } from "./PriceChart";
import "./ArenaView.css";

export type ArenaFeedbackKind =
  | "idle"
  | "pending"
  | "queued"
  | "missed-cutoff"
  | "banked"
  | "flat-needs-side"
  | "unreachable"
  | "tied"
  | "reconnecting"
  | "paused";

export interface ArenaFeedback {
  kind: ArenaFeedbackKind;
  message: string;
  detail?: string;
}

export interface ArenaViewProps {
  round: RoundView;
  plan: PlanView | null;
  /** Back link target (e.g. "/" or "/rooms"). */
  backTo?: string;
  /** Explicit badge label ("Replay · Recorded market", "Practice · Bots", "Watch", "Live · TEE"). */
  modeBadge: string;
  /** Optional subtitle in top bar (e.g., "Room V7K4 · Friday close"). */
  roomSubtitle?: string;
  /** True for Watch / read-only spectator route. */
  readOnly?: boolean;
  /** True when user tapped a control and is awaiting Ack. */
  isSending?: boolean;
  /** Which draft/pending side is currently being sent. */
  pendingDraft?: { side?: Side; target?: Rank } | null;
  /** Explicit status feedback rendered adjacent to controls. */
  feedback?: ArenaFeedback | null;
  /** Optional forced bank stamp (for Banked state or actual fill at M89). */
  bankStamp?: BankStampData | null;
  /** Optional connection banner status. */
  connectionState?: "live" | "reconnecting" | "paused";
  /** Seconds left until next window cutoff (1..3). Null if locked. */
  cutoffSeconds?: number | null;
  /** Visible start mark on chart. */
  chartFromMark?: number;
  /** Chart height on desktop. */
  chartHeight?: number;
  /** Handlers for editable arena (omitted on readOnly). */
  onSelectSide?: (side: Side) => void;
  onSelectTarget?: (rank: Rank) => void;
  onClearPlan?: () => void;
  onRejoin?: () => void;
  /** Optional footer slot (e.g. replay step bar or result button). */
  footerSlot?: React.ReactNode;
  /** Optional extra banner above stats. */
  topBanner?: React.ReactNode;
  /** Optional watch action CTA. */
  watchAction?: React.ReactNode;
  /** Recent observed events (derived from @king/engine diff()). */
  eventFeed?: readonly string[];
  /** Show pulsing live square beside clock. */
  isClockLive?: boolean;
}

export function ArenaView({
  round,
  plan,
  backTo = "/",
  modeBadge,
  roomSubtitle,
  readOnly = false,
  isSending = false,
  pendingDraft = null,
  feedback = null,
  bankStamp = null,
  connectionState = "live",
  cutoffSeconds,
  chartFromMark,
  chartHeight = 310,
  onSelectSide,
  onSelectTarget,
  onClearPlan,
  onRejoin,
  footerSlot,
  topBanner,
  watchAction,
  eventFeed = [],
  isClockLive = false,
}: ArenaViewProps) {
  const scores = useMemo(() => round.seats.map((s) => s.score), [round.seats]);
  const ranks = useMemo(() => competitionRanks(scores), [scores]);
  const meIdx = useMemo(() => round.seats.findIndex((s) => s.isMe), [round.seats]);
  const me = meIdx >= 0 ? round.seats[meIdx] ?? null : null;
  const myRank = meIdx >= 0 ? (ranks[meIdx] ?? round.seats.length) : null;

  // Sort standings by competition rank ascending, then seat index (stable order during ties)
  const orderedSeats = useMemo(() => {
    return round.seats
      .map((s, idx) => ({ seat: s, idx, rank: ranks[idx] ?? round.seats.length }))
      .sort((a, b) => a.rank - b.rank || a.idx - b.idx);
  }, [round.seats, ranks]);

  const maxScore = useMemo(() => Math.max(...scores), [scores]);
  const leaderCount = useMemo(
    () => scores.filter((s) => s === maxScore).length,
    [scores, maxScore],
  );
  const isTiedAtTop = leaderCount > 1;
  const isMeSoleLeader = meIdx >= 0 && ranks[meIdx] === 1 && leaderCount === 1;
  const isMeTiedLeader = meIdx >= 0 && ranks[meIdx] === 1 && leaderCount > 1;

  // Compute remaining seconds and next-window cutoff
  const remainingSec = Math.max(0, round.marksTotal - round.mark);
  const isFinalLock = round.nextBoundary === null && round.mark < round.marksTotal;
  const isEnded = round.mark >= round.marksTotal || round.phase === "ended" || round.phase === "settled";
  const effectiveCutoff =
    cutoffSeconds !== undefined
      ? cutoffSeconds
      : round.nextBoundary !== null
        ? Math.max(1, round.nextBoundary - round.mark)
        : null;

  // Effective side for conditional line computation:
  // If editing a next plan side, preview with that; otherwise use current side.
  const queuedSide = plan?.next?.side ?? null;
  const queuedTarget = plan?.next?.target ?? null;
  const armedTarget = plan?.armed?.target ?? null;
  const displayTarget = armedTarget ?? queuedTarget ?? undefined;

  const isSoleLeaderMe = meIdx >= 0 && ranks[meIdx] === 1 && leaderCount === 1;
  const chartLines: Line[] = useMemo(() => {
    if (round.priceTicks === null) return [];
    const view = { seats: round.seats, priceTicks: round.priceTicks, market: round.market };
    if (readOnly) {
      const leaderIdx = orderedSeats[0]?.idx ?? 0;
      return threatsToLeader(view, leaderIdx);
    }
    if (meIdx < 0 || !me) return [];
    if (isSoleLeaderMe) {
      return threatsToLeader(view, meIdx);
    }
    if (me.side === 0 && (queuedSide === null || queuedSide === 0) && armedTarget === null) {
      return [];
    }
    const plannedSide: Side =
      queuedSide !== null && queuedSide !== undefined ? queuedSide : me.side;
    // Pass target only when it differs from #1 so the next-pass (#2) rail stays visible alongside #1.
    const secondaryTarget = displayTarget !== undefined && displayTarget !== 1 ? displayTarget : undefined;
    return linesFor(view, meIdx, plannedSide, secondaryTarget);
  }, [
    readOnly,
    orderedSeats,
    round.seats,
    round.priceTicks,
    round.market,
    meIdx,
    me,
    isSoleLeaderMe,
    queuedSide,
    armedTarget,
    displayTarget,
  ]);

  const previewLine: Line | null = useMemo(() => {
    if (readOnly || !isSending || !pendingDraft || meIdx < 0 || round.priceTicks === null) return null;
    if (pendingDraft.target === undefined && pendingDraft.side === undefined) return null;
    const pSide = pendingDraft.side ?? me?.side ?? 0;
    if (pSide === 0) return null;
    const computed = linesFor(
      { seats: round.seats, priceTicks: round.priceTicks },
      meIdx,
      pSide,
      pendingDraft.target,
    );
    return computed[0] ?? null;
  }, [readOnly, isSending, pendingDraft, meIdx, me, round.seats, round.priceTicks]);

  // Bank stamp detection: explicit prop OR actual bankMark matching current mark
  const effectiveBankStamp: BankStampData | null = useMemo(() => {
    if (bankStamp) return bankStamp;
    if (me && me.bankMark !== null && me.bankMark <= round.mark) {
      const fillPrice = round.tape[me.bankMark];
      if (typeof fillPrice === "number") {
        return {
          mark: me.bankMark,
          priceTicks: fillPrice,
          score: me.score,
        };
      }
    }
    return null;
  }, [bankStamp, me, round.mark, round.tape]);

  // Secondary bank button rank (e.g. #2 when you're #3, or #3 when you're #4)
  const secondaryBankRank: Rank | null = useMemo(() => {
    if (myRank === null) return null;
    if (myRank > 2) return myRank - 1;
    if (queuedTarget && queuedTarget > 1) return queuedTarget;
    if (round.seats.length >= 3) return 2;
    return null;
  }, [myRank, queuedTarget, round.seats.length]);

  const controlsDisabled =
    readOnly ||
    isEnded ||
    isFinalLock ||
    connectionState !== "live" ||
    round.nextBoundary === null;

  // Keyboard shortcuts (02-UI-and-Flows.md §2): ignored when typing in inputs
  React.useEffect(() => {
    if (controlsDisabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "l") { e.preventDefault(); onSelectSide?.(1); }
      else if (k === "f") { e.preventDefault(); onSelectSide?.(0); }
      else if (k === "s") { e.preventDefault(); onSelectSide?.(-1); }
      else if (k === "1" && !(myRank === 1 && !isMeTiedLeader)) { e.preventDefault(); onSelectTarget?.(1); }
      else if (k === "2" && secondaryBankRank !== null && (myRank ?? 99) > secondaryBankRank) {
        e.preventDefault();
        onSelectTarget?.(secondaryBankRank);
      } else if (k === "c" || k === "escape") {
        if (plan?.next) { e.preventDefault(); onClearPlan?.(); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controlsDisabled, onSelectSide, onSelectTarget, onClearPlan, myRank, isMeTiedLeader, secondaryBankRank, plan]);

  const minScore = useMemo(() => Math.min(...scores, 0), [scores]);
  const scoreSpan = Math.max(1, maxScore - minScore);
  const priceDelta =
    round.priceTicks !== null && round.anchorTicks !== null
      ? round.priceTicks - round.anchorTicks
      : null;

  const activeSideSelected: Side | null = isSending && pendingDraft?.side !== undefined
    ? pendingDraft.side
    : queuedSide;

  const activeTargetSelected: Rank | null = isSending && pendingDraft?.target !== undefined
    ? pendingDraft.target
    : queuedTarget;

  const estTimeRewardMe = meIdx >= 0 ? (round.estTimeReward[meIdx] ?? 0n) : 0n;
  const hasPool = round.pool > 0n;

  return (
    <div className="arena-root">
      {/* 1 · Top Score Strip */}
      <header className="arena-topbar">
        <div className="arena-topbar-left">
          <Link to={backTo} className="arena-back-btn" aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} />
          </Link>
          <span
            className="font-display"
            style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.03em" }}
          >
            {round.market.symbol}
          </span>
          <span
            className={`pill${modeBadge.includes("Live") ? " pill-positive" : modeBadge.includes("Watch") ? " pill-muted" : " pill-ink"}`}
          >
            {modeBadge.includes("Watch") && <Eye size={12} />}
            {modeBadge}
          </span>
          {roomSubtitle && (
            <span className="muted-text" style={{ fontSize: 12 }}>
              {roomSubtitle}
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {connectionState === "reconnecting" && (
            <span className="pill pill-negative">
              <WifiOff size={12} /> Reconnecting
            </span>
          )}
          {connectionState === "paused" && (
            <span className="pill pill-crown">
              <PauseCircle size={12} /> Paused
            </span>
          )}
          <div style={{ textAlign: "right" }}>
            <div className="arena-clock" aria-live="off" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              {isClockLive && !isEnded && connectionState === "live" && (
                <span className="live-sq" aria-hidden="true" />
              )}
              <span>
                {connectionState === "paused"
                  ? formatCountdown(remainingSec)
                  : isEnded
                    ? "00:00"
                    : formatCountdown(remainingSec)}
              </span>
            </div>
            <div className="font-mono muted-text" style={{ fontSize: 11 }}>
              M{round.mark}/{round.marksTotal}
            </div>
          </div>
        </div>
      </header>

      {/* Connection / Pause banners */}
      {topBanner}
      {connectionState === "reconnecting" && (
        <div
          className="notice-banner danger"
          style={{ margin: "8px 0 0", borderRadius: 0 }}
          role="alert"
        >
          <div>
            <strong>Reconnecting</strong> — last verified score shown. Your current accepted
            position may still move.
          </div>
          {onRejoin && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRejoin}>
              Rejoin
            </button>
          )}
        </div>
      )}
      {connectionState === "paused" && (
        <div
          className="notice-banner warn"
          style={{ margin: "8px 0 0", borderRadius: 0 }}
          role="alert"
        >
          <div>
            <strong>Market paused for everyone.</strong> Clock frozen and pending drafts cleared
            until the feed recovers.
          </div>
        </div>
      )}

      {/* 2 · Personal State Strip (virtual P&L strictly separated from token amount) */}
      {!readOnly && me && (
        <section className="arena-stats" aria-label="Your current status">
          <div className="stat-cell">
            <span className="stat-label">Place</span>
            <span className="stat-value-lg">
              {isMeTiedLeader && <CrownMark size={18} />}
              {isMeSoleLeader && <CrownMark size={18} />}
              #{myRank}
              <span
                className="muted-text"
                style={{ fontSize: 16, fontWeight: 500, marginLeft: 4 }}
              >
                of {round.capacity}
              </span>
            </span>
            {isTiedAtTop && (
              <span className="stat-sub" style={{ color: "var(--color-crown-ink)", fontWeight: 600 }}>
                {isMeTiedLeader ? "Tied for #1 · not sole lead" : "Leaders tied"}
              </span>
            )}
          </div>

          <div className="stat-cell">
            <span className="stat-label">Virtual P&amp;L</span>
            <span
              className={`stat-value-lg${me.score > 0 ? " pnl-pos" : me.score < 0 ? " pnl-neg" : ""}`}
            >
              {formatVirtualPnl(me.score, round.market)}
            </span>
            <span className="stat-sub">Simulated score · not tokens</span>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Current side</span>
            <span className="stat-value-md" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span aria-hidden="true" style={{ fontFamily: "var(--font-body)", fontWeight: 700, fontSize: 18 }}>
                {sideArrow(me.side)}
              </span>
              {sideLabel(me.side)}
              {me.bankMark === round.mark && (
                <span className="pill pill-crown" style={{ marginLeft: 2 }}>
                  Banked
                </span>
              )}
            </span>
            <span className="stat-sub">
              {armedTarget !== null
                ? `Armed: Bank at #${armedTarget}`
                : me.side === 0
                  ? "Score frozen until next trade"
                  : "Live exposure (locked now)"}
            </span>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Est. time reward</span>
            <span className="stat-value-md tnum">
              {hasPool
                ? `${formatTokenAmount(estTimeRewardMe, round.mint.decimals, 2, 6)} test USDC`
                : "Practice · no prize"}
            </span>
            <span className="stat-sub">
              {hasPool
                ? `Pool ${formatTokenAmount(round.pool, round.mint.decimals, 2, 6)} test USDC · no cash value`
                : "Local simulation only"}
            </span>
          </div>
        </section>
      )}

      {/* Spectator summary strip */}
      {readOnly && (
        <section className="arena-stats" aria-label="Spectator overview">
          <div className="stat-cell">
            <span className="stat-label">Leader</span>
            <span className="stat-value-md" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CrownMark size={16} />
              {orderedSeats[0]?.seat.alias ?? "—"}
              {isTiedAtTop && <span className="pill pill-muted">Tied #{1}</span>}
            </span>
            <span className="stat-sub">
              {orderedSeats[0] ? `${sideArrow(orderedSeats[0].seat.side)} ${sideLabel(orderedSeats[0].seat.side)} exposed` : "—"}
            </span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Leading score</span>
            <span className={`stat-value-md${maxScore > 0 ? " pnl-pos" : ""}`}>
              {formatVirtualPnl(maxScore, round.market)}
            </span>
            <span className="stat-sub">Virtual P&amp;L</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Prize pool</span>
            <span className="stat-value-md tnum">
              {hasPool
                ? `${formatTokenAmount(round.pool, round.mint.decimals, 0)} test USDC`
                : "Practice · no prize"}
            </span>
            <span className="stat-sub">Devnet · no cash value</span>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Privacy</span>
            <span className="stat-value-md">Read-only</span>
            <span className="stat-sub">Queued plans hidden</span>
          </div>
        </section>
      )}

      {/* 3 & 4 · Chart (~70%) + Standings Rail (~30%) */}
      <div className="arena-field">
        <section className="arena-chart-col" aria-label="Price chart and target levels">
          <div className="arena-chart-meta">
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span className="arena-price-readout">
                {formatPrice(round.priceTicks, round.market)}
              </span>
              {priceDelta !== null && (
                <span
                  className={`font-mono${priceDelta > 0 ? " pnl-pos" : priceDelta < 0 ? " pnl-neg" : " muted-text"}`}
                  style={{ fontSize: 12, fontWeight: 600 }}
                >
                  {formatVirtualPnl(priceDelta, round.market)} vs open
                </span>
              )}
              {round.anchorTicks !== null && (
                <span className="muted-text font-mono" style={{ fontSize: 11.5 }}>
                  Open {formatPrice(round.anchorTicks, round.market)}
                </span>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {armedTarget !== null && (
                <span className="pill pill-crown">Armed · Bank at #{armedTarget}</span>
              )}
              {isFinalLock && !isEnded && (
                <span className="pill pill-ink">
                  <Lock size={11} /> Final 3s locked
                </span>
              )}
            </div>
          </div>

          <PriceChart
            tape={round.tape}
            mark={round.mark}
            fromMark={chartFromMark}
            toMark={90}
            market={round.market}
            lines={chartLines}
            previewLine={previewLine}
            armedTargetRank={armedTarget}
            bankStamp={effectiveBankStamp}
            anchorTicks={round.anchorTicks}
            height={chartHeight}
          />
          {eventFeed.length > 0 && (
            <div className="event-strip" aria-live="polite" aria-label="Recent match events">
              {eventFeed.slice(0, 3).map((evt, idx) => (
                <div key={`${idx}-${evt}`} style={{ opacity: idx === 0 ? 1 : 0.65, color: idx === 0 ? "var(--color-ink)" : undefined }}>
                  {evt}
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="arena-standings-col" aria-label="Standings">
          <div className="standings-header">
            <span className="section-label">Standings</span>
            <span className="muted-text" style={{ fontSize: 11 }}>
              {readOnly ? "Public scores only" : "Tap higher rank to Bank"}
            </span>
          </div>

          <div className="standings-list" role="list">
            {orderedSeats.map(({ seat, idx, rank }) => {
              const isLeader = rank === 1;
              const isEligibleTarget =
                !readOnly &&
                !controlsDisabled &&
                myRank !== null &&
                rank < myRank &&
                !seat.isMe;
              const isSelectedTarget = !readOnly && activeTargetSelected === rank && rank < (myRank ?? 0);
              const targetClass =
                isSelectedTarget && rank === 1
                  ? " is-target-selected"
                  : isSelectedTarget
                    ? " is-target-pink"
                    : "";

              return (
                <button
                  key={`${seat.seat}-${seat.alias}`}
                  type="button"
                  role="listitem"
                  disabled={!isEligibleTarget}
                  onClick={() => {
                    if (isEligibleTarget && onSelectTarget) {
                      onSelectTarget(rank);
                    }
                  }}
                  className={`standing-row${seat.isMe ? " is-me" : ""}${targetClass}`}
                  aria-label={`${seat.alias}, rank ${rank}, ${formatVirtualPnl(seat.score, round.market)}, currently ${sideLabel(seat.side)}${isEligibleTarget ? `. Tap to bank at #${rank}` : ""}`}
                >
                  <span className="standing-rank">
                    {isLeader && <CrownMark size={13} />}
                    #{rank}
                  </span>
                  <Avatar
                    id={avatarIdForAlias(seat.alias, idx)}
                    alias={seat.alias}
                    size={30}
                    isBot={seat.isBot}
                  />
                  <span className="standing-name-wrap">
                    <span className="standing-name">
                      <span>{seat.alias}</span>
                      {seat.isMe && <span className="pill pill-ink" style={{ padding: "1px 6px", fontSize: 10 }}>You</span>}
                      {seat.isBot && <span className="pill pill-muted" style={{ padding: "1px 6px", fontSize: 10 }}>Bot</span>}
                    </span>
                    <span className="standing-sub">
                      <span>
                        {sideArrow(seat.side)} {sideLabel(seat.side)}
                      </span>
                      {seat.bankMark !== null && (
                        <span>· Banked M{seat.bankMark}</span>
                      )}
                      {/* PRIVACY RULE: Never show rival queued sides or untriggered rank targets */}
                    </span>
                  </span>
                  <span
                    className={`standing-score${seat.score > 0 ? " pnl-pos" : seat.score < 0 ? " pnl-neg" : ""}`}
                  >
                    {formatVirtualPnl(seat.score, round.market)}
                  </span>
                  <span
                    className={`standing-bar${isLeader ? " is-leader" : seat.isMe ? " is-me" : ""}`}
                    style={{
                      width: `${Math.max(4, Math.min(100, ((seat.score - minScore) / scoreSpan) * 100))}%`,
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* 5 · Order Tray (Hidden on Watch; strictly separates Current position vs Next move) */}
      {!readOnly && me && (
        <section className="arena-tray" aria-label="Order controls">
          {/* Band A · CURRENT POSITION (locked right now) */}
          <div className="tray-current">
            <div className="tray-header-row">
              <span className="section-label">Current position · locked now</span>
              {me.bankMark === round.mark ? (
                <span className="pill pill-crown">Banked</span>
              ) : (
                <span className="pill pill-muted">M{round.mark}</span>
              )}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div className="font-display" style={{ fontSize: 24, fontWeight: 800, display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{ fontFamily: "var(--font-body)", fontWeight: 700, fontSize: 20 }}>
                  {sideArrow(me.side)}
                </span>
                <span>{sideLabel(me.side)}</span>
              </div>
              <div className="font-mono" style={{ fontSize: 13, fontWeight: 600 }}>
                {me.bankMark === round.mark
                  ? `Banked ${formatVirtualPnl(me.score, round.market)} · Flat`
                  : armedTarget !== null
                    ? `Armed · Bank at #${armedTarget}`
                    : me.side === 0
                      ? "Score frozen"
                      : "No active exit"}
              </div>
            </div>
            {armedTarget !== null && plan?.armed && (
              <div className="muted-text" style={{ fontSize: 12 }}>
                Active through M{plan.armed.untilMark}. Fires only if positive and #{armedTarget} is secured at an official mark.
              </div>
            )}
            {me.bankMark === round.mark && (
              <div className="muted-text" style={{ fontSize: 12 }}>
                Next order cleared on fill. You can pick a new side for the next window if available.
              </div>
            )}
          </div>

          {/* Band B · NEXT MOVE (editable until 3s boundary cutoff) */}
          {isFinalLock || isEnded ? (
            <div className="lock-panel">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 15 }}>
                  <Lock size={16} />
                  {isEnded ? "Round complete" : "Final 3s · choices locked"}
                </span>
                {armedTarget !== null && !isEnded && (
                  <span className="pill pill-crown">Armed · #{armedTarget}</span>
                )}
              </div>
              <span className="muted-text" style={{ fontSize: 13 }}>
                {isEnded
                  ? "Final standings frozen at the bell (M90). Review result breakdown."
                  : "No further window exists. Your current exposure and active Bank order run to the bell."}
              </span>
            </div>
          ) : (
            <div className="tray-next">
              <div className="tray-header-row">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="section-label" style={{ color: "var(--color-ink)" }}>
                    Next move · M{round.nextBoundary}
                  </span>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color:
                        effectiveCutoff !== null && effectiveCutoff <= 1
                          ? "var(--color-crown-ink)"
                          : "var(--color-text-secondary)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Clock size={12} />
                    Next in {effectiveCutoff ?? 0}s
                  </span>
                </div>

                {/* Discreet 3-segment cutoff indicator (DESIGN.md) */}
                <div className="cutoff-segments" aria-hidden="true">
                  {[1, 2, 3].map((seg) => {
                    const active = effectiveCutoff !== null && seg <= effectiveCutoff;
                    const urgent = effectiveCutoff === 1 && seg === 1;
                    return (
                      <span
                        key={seg}
                        className={`cutoff-seg${active ? (urgent ? " urgent" : " active") : ""}`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Three equal-sized neutral side controls for the NEXT window */}
              <div className="side-group" role="group" aria-label="Next window direction">
                {(
                  [
                    { side: 1 as Side, label: "Long", icon: ArrowUp },
                    { side: 0 as Side, label: "Flat", icon: Minus },
                    { side: -1 as Side, label: "Short", icon: ArrowDown },
                  ] as const
                ).map(({ side, label, icon: Icon }) => {
                  const isPendingThis = isSending && pendingDraft?.side === side;
                  const isSelected = !isPendingThis && activeSideSelected === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={controlsDisabled}
                      aria-pressed={isSelected}
                      onClick={() => onSelectSide?.(side)}
                      className={`side-btn${isPendingThis ? " pending" : isSelected ? " selected" : ""}`}
                    >
                      {isPendingThis ? (
                        <Loader2 size={14} className="spin" />
                      ) : (
                        <Icon size={15} strokeWidth={2.2} />
                      )}
                      <span>{label}</span>
                      <span className="kbd-hint" aria-hidden="true">{label[0]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Bank at #1, Bank at #k, Clear */}
              <div className="bank-row">
                <button
                  type="button"
                  disabled={controlsDisabled || (myRank !== null && myRank === 1 && !isMeTiedLeader)}
                  aria-pressed={activeTargetSelected === 1}
                  onClick={() => onSelectTarget?.(1)}
                  className={`bank-btn${
                    isSending && pendingDraft?.target === 1
                      ? " pending-outline"
                      : activeTargetSelected === 1
                        ? " crown-selected"
                        : ""
                  }`}
                >
                  <CrownMark size={13} />
                  <span>Bank at #1</span>
                  <span className="kbd-hint" aria-hidden="true">1</span>
                </button>

                {secondaryBankRank !== null && (
                  <button
                    type="button"
                    disabled={controlsDisabled || (myRank !== null && myRank <= secondaryBankRank)}
                    aria-pressed={activeTargetSelected === secondaryBankRank}
                    onClick={() => onSelectTarget?.(secondaryBankRank)}
                    className={`bank-btn${
                      isSending && pendingDraft?.target === secondaryBankRank
                        ? " pending-outline"
                        : activeTargetSelected === secondaryBankRank
                          ? " pink-selected"
                          : ""
                    }`}
                  >
                    <span>Bank at #{secondaryBankRank}</span>
                    <span className="kbd-hint" aria-hidden="true">2</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={controlsDisabled || (!plan?.next && !isSending)}
                  onClick={() => onClearPlan?.()}
                  className="clear-btn"
                  aria-label="Clear next move"
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <X size={13} /> Clear
                    <span className="kbd-hint" aria-hidden="true">C</span>
                  </span>
                </button>
              </div>

              {/* Explicit state feedback directly beside controls */}
              <div className="feedback-line" aria-live="polite">
                <FeedbackReadout feedback={feedback} plan={plan} isSending={isSending} />
                {plan?.next && !isSending && (
                  <span className="font-mono muted-text" style={{ fontSize: 11 }}>
                    Ack #{plan.next.revision} · M{plan.next.boundary}
                  </span>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Spectator CTA bar */}
      {readOnly && watchAction && (
        <div style={{ padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span className="muted-text" style={{ fontSize: 13 }}>
            Spectating read-only. Rivals’ queued sides and Bank targets stay hidden.
          </span>
          {watchAction}
        </div>
      )}

      {/* Footer connection & honesty notice */}
      <footer className="arena-footer">
        <span>
          {modeBadge.includes("Practice")
            ? "Local practice · simulated SOL/USD vs labeled bots · no prize"
            : modeBadge.includes("Replay") || modeBadge.includes("Recorded")
              ? "Recorded market · illustrative SOL/USD prices, no live oracle or tokens moved"
              : "Solana Devnet · MagicBlock Private ER · test USDC has no cash value"}
        </span>
        <span className="font-mono">
          {round.layer === "tee" ? "Private ER" : "Base layer"} · {round.roundId}
        </span>
      </footer>

      {footerSlot}
    </div>
  );
}

function FeedbackReadout({
  feedback,
  plan,
  isSending,
}: {
  feedback: ArenaFeedback | null;
  plan: PlanView | null;
  isSending: boolean;
}) {
  if (isSending || feedback?.kind === "pending") {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600 }}>
        <span>Sending…</span>
        {plan?.next && (
          <span className="muted-text" style={{ fontWeight: 400 }}>
            (last accepted: {formatPlanBrief(plan.next)})
          </span>
        )}
      </span>
    );
  }
  if (feedback && feedback.kind !== "idle") {
    const color =
      feedback.kind === "missed-cutoff" || feedback.kind === "flat-needs-side"
        ? "var(--color-negative)"
        : feedback.kind === "banked" || feedback.kind === "unreachable" || feedback.kind === "tied"
          ? "var(--color-crown-ink)"
          : "var(--color-positive)";
    return (
      <span style={{ color, display: "inline-flex", alignItems: "center", gap: 5 }}>
        {feedback.kind === "queued" && <Check size={14} strokeWidth={2.5} />}
        <span>{feedback.message}</span>
        {feedback.detail && (
          <span className="muted-text" style={{ fontWeight: 400 }}>
            · {feedback.detail}
          </span>
        )}
      </span>
    );
  }
  if (plan?.next) {
    return (
      <span style={{ color: "var(--color-positive)", display: "inline-flex", alignItems: "center", gap: 5 }}>
        <Check size={14} strokeWidth={2.5} />
        <span>Queued · {formatPlanBrief(plan.next)}</span>
      </span>
    );
  }
  return <span className="muted-text">No change queued — current side continues</span>;
}

function formatPlanBrief(next: NonNullable<PlanView["next"]>): string {
  const parts: string[] = [];
  if (next.side !== null) parts.push(sideLabel(next.side));
  if (next.target !== null) parts.push(`Bank at #${next.target}`);
  return parts.length > 0 ? parts.join(" + ") : "Clear";
}
