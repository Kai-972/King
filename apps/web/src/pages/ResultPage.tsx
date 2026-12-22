import React, { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, ExternalLink, RotateCcw } from "lucide-react";
import {
  buildFixtureRoundView,
  competitionRanks,
  computeAwards,
  estTimeRewards,
  FIXTURE_SOL_USD,
  getCanonicalWhatIf,
  type RoundView,
} from "../data/king";
import {
  avatarIdForAlias,
  formatPrice,
  formatTokenAmount,
  formatVirtualPnl,
  sideArrow,
  sideLabel,
} from "../lib/format";
import { Avatar } from "../components/Avatar";
import { CrownMark, DiagonalStamp } from "../components/Brand";
import { PriceChart } from "../components/PriceChart";

interface PracticeLocationState {
  round?: RoundView;
  endingLabel?: string;
}

export function ResultPage() {
  const { id = "fixture-a" } = useParams();
  const location = useLocation();
  const practiceState = (location.state as PracticeLocationState | null) ?? null;

  const isPractice = id === "practice" || Boolean(practiceState?.round);
  const initialEnding: "A" | "B" = id.toLowerCase().includes("b") ? "B" : "A";
  const [ending, setEnding] = useState<"A" | "B">(initialEnding);
  const [showWhatIfHold, setShowWhatIfHold] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const actualRound = useMemo(() => {
    if (isPractice && practiceState?.round) {
      return practiceState.round;
    }
    return buildFixtureRoundView({
      roundId: ending === "A" ? "fixture-a" : "fixture-b",
      ending,
      bank: true,
      mark: 90,
    });
  }, [isPractice, practiceState, ending]);

  const holdRound = useMemo(() => {
    if (isPractice) return null;
    return buildFixtureRoundView({
      roundId: ending === "A" ? "fixture-a-hold" : "fixture-b-hold",
      ending,
      bank: false,
      mark: 90,
    });
  }, [isPractice, ending]);

  const scores = actualRound.seats.map((s) => s.score);
  const ranks = competitionRanks(scores);
  const meIdx = actualRound.seats.findIndex((s) => s.isMe);
  const me = meIdx >= 0 ? actualRound.seats[meIdx]! : actualRound.seats[0]!;
  const myRank = meIdx >= 0 ? (ranks[meIdx] ?? 1) : 1;

  const sortedByRank = actualRound.seats
    .map((s, idx) => ({ seat: s, idx, rank: ranks[idx] ?? actualRound.seats.length }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx);

  const maxScore = Math.max(...scores);
  const winners = sortedByRank.filter((r) => r.seat.score === maxScore);
  const isSharedWin = winners.length > 1;
  const isMeWinner = myRank === 1;
  const runnerUp = sortedByRank.find((r) => r.seat.score < maxScore);
  const marginTicks = runnerUp ? maxScore - runnerUp.seat.score : 0;
  const myLossMargin = maxScore - me.score;

  // Token breakdown (strictly separate from virtual P&L)
  const hasPool = actualRound.pool > 0n;
  const timeRewards = hasPool
    ? estTimeRewards(actualRound.pool, actualRound.seats.map((s) => s.weight))
    : actualRound.seats.map(() => 0n);
  const awards = hasPool
    ? actualRound.awards ?? computeAwards(actualRound.pool, actualRound.seats.map((s) => s.weight), scores)
    : actualRound.seats.map(() => 0n);

  const myTimeReward = meIdx >= 0 ? (timeRewards[meIdx] ?? 0n) : 0n;
  const myTotalAward = meIdx >= 0 ? (awards[meIdx] ?? 0n) : 0n;
  const myFinishAward = myTotalAward > myTimeReward ? myTotalAward - myTimeReward : 0n;

  // What-if stats (never changes actual payable amount!)
  const whatIfOutcome = useMemo(() => (isPractice ? null : getCanonicalWhatIf(ending)), [isPractice, ending]);
  const copySummary = async () => {
    const line = `king · ${isPractice ? "Practice" : `Replay Ending ${ending}`} · #${myRank}/${actualRound.capacity} · ${formatVirtualPnl(me.score, actualRound.market)} virtual P&L`;
    try {
      await navigator.clipboard.writeText(line);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1600);
    } catch {
      // ignore
    }
  };

  const headline = useMemo(() => {
    if (isSharedWin && isMeWinner) {
      return `Shared #1 (${winners.length}-way tie)`;
    }
    if (isMeWinner) {
      return `You won by ${formatVirtualPnl(marginTicks, actualRound.market).replace("+", "")}`;
    }
    const leaderName = winners[0]?.seat.alias ?? "Leader";
    return `${leaderName} won by ${formatVirtualPnl(myLossMargin, actualRound.market).replace("+", "")}`;
  }, [isSharedWin, isMeWinner, winners, marginTicks, myLossMargin, actualRound.market]);

  const displayedRound = showWhatIfHold && holdRound ? holdRound : actualRound;

  return (
    <div className="page-stack" style={{ maxWidth: 940, margin: "0 auto" }}>
      {/* Header bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <Link to={isPractice ? "/practice" : "/match/fixture-a"} className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Back
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-ink">
            {isPractice ? "Practice · Local engine" : "Replay · Recorded market"}
          </span>
          {!isPractice && (
            <>
              <button
                type="button"
                className={`variant-chip${ending === "A" ? " active" : ""}`}
                onClick={() => {
                  setEnding("A");
                  setShowWhatIfHold(false);
                }}
              >
                Ending A (Win)
              </button>
              <button
                type="button"
                className={`variant-chip${ending === "B" ? " active" : ""}`}
                onClick={() => {
                  setEnding("B");
                  setShowWhatIfHold(false);
                }}
              >
                Ending B (Loss)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Poster Hero */}
      <section
        className="rule-b"
        style={{
          paddingBottom: 28,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 24,
          alignItems: "end",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <DiagonalStamp
            variant={isPractice ? "practice" : isSharedWin ? "tie" : isMeWinner ? "win" : "loss"}
          />
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, flexWrap: "wrap" }}>
            <span
              className="font-display tnum"
              style={{
                fontSize: "clamp(60px, 10vw, 96px)",
                fontWeight: 900,
                lineHeight: 0.88,
                letterSpacing: "-0.04em",
                color: isMeWinner ? "var(--color-orange)" : "var(--color-pink)",
              }}
            >
              {isMeWinner && <CrownMark size={38} />}#{myRank}
            </span>
            <h1 className="page-title" style={{ fontSize: "clamp(30px, 4.6vw, 48px)", fontStyle: "italic" }}>
              {headline}
            </h1>
          </div>
          <p className="muted-text" style={{ margin: 0, fontSize: 15 }}>
            {!isPractice && me.bankMark !== null
              ? `Banked at M${me.bankMark} (${formatPrice(actualRound.tape[me.bankMark] ?? null, actualRound.market)}) · Final bell ${formatPrice(actualRound.priceTicks, actualRound.market)}`
              : `Final bell ${formatPrice(actualRound.priceTicks, actualRound.market)} · ${actualRound.capacity} seats · ${actualRound.market.symbol}`}
          </p>
        </div>

        {/* SEPARATE Regions: Virtual P&L vs Test USDC */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div className="surface-panel" style={{ padding: 14 }}>
            <div className="section-label">Virtual P&amp;L</div>
            <div
              className={`font-display tnum${me.score > 0 ? " pnl-pos" : me.score < 0 ? " pnl-neg" : ""}`}
              style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.05, marginTop: 4 }}
            >
              {formatVirtualPnl(me.score, actualRound.market)}
            </div>
            <div className="muted-text" style={{ fontSize: 11, marginTop: 4 }}>
              Simulated score · not money
            </div>
          </div>

          <div
            className="surface-panel"
            style={{
              padding: 16,
              background: hasPool && myTotalAward > 0n ? "#1d120c" : "var(--color-surface)",
              borderColor: hasPool && myTotalAward > 0n ? "var(--color-orange)" : "var(--color-border-subtle)",
              borderLeft: hasPool && myTotalAward > 0n ? "4px solid var(--color-orange)" : undefined,
            }}
          >
            <div className="section-label">
              {hasPool ? "Test prize award" : "Mode"}
            </div>
            <div className="font-display tnum" style={{ fontSize: hasPool ? 24 : 20, fontWeight: 700, lineHeight: 1.1, marginTop: 6 }}>
              {hasPool
                ? `${formatTokenAmount(myTotalAward, actualRound.mint.decimals)} test USDC`
                : "No prize"}
            </div>
            <div className="muted-text" style={{ fontSize: 11, marginTop: 4 }}>
              {hasPool ? "Devnet · no cash value" : "Practice round"}
            </div>
          </div>
        </div>
      </section>

      {/* Prize Breakdown Ledger (only if pool > 0) */}
      {hasPool ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <h2 className="font-display" style={{ margin: 0, fontSize: 22, letterSpacing: "-0.02em" }}>
              Your award breakdown
            </h2>
            <span className="pill pill-muted">
              {isPractice ? "Practice" : "Recorded fixture · claimable preview"}
            </span>
          </div>

          <div style={{ borderTop: "1px solid var(--color-border-subtle)" }}>
            <div className="rule-b" style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", fontSize: 15 }}>
              <span>Finish award (70%+ pool split among #1)</span>
              <span className="font-mono" style={{ fontWeight: 600 }}>
                {formatTokenAmount(myFinishAward, actualRound.mint.decimals)} test USDC
              </span>
            </div>
            <div className="rule-b" style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", fontSize: 15 }}>
              <span>Time reward (leading while exposed &amp; positive)</span>
              <span className="font-mono" style={{ fontWeight: 600 }}>
                {formatTokenAmount(myTimeReward, actualRound.mint.decimals)} test USDC
              </span>
            </div>
            <div className="rule-b" style={{ display: "flex", justifyContent: "space-between", padding: "14px 0", fontSize: 16, fontWeight: 700 }}>
              <span>Total test USDC entitlement (no cash value)</span>
              <span className="font-mono">
                {formatTokenAmount(myTotalAward, actualRound.mint.decimals)} test USDC
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", paddingTop: 4 }}>
            <Link
              to={`/rewards/${ending === "A" ? "fixture-a" : "fixture-b"}`}
              className="btn btn-primary"
            >
              <CheckCircle2 size={16} /> Claim test USDC
            </Link>
            <span className="muted-text" style={{ fontSize: 12 }}>
              Separate from Bank/Flat during the match. Goes only to the seated wallet on Devnet.
            </span>
          </div>
        </section>
      ) : (
        <div className="notice-banner">
          <span>
            <strong>Practice round.</strong> Local score only — no tokens or prizes are issued.
          </span>
          <Link to="/practice" className="btn btn-primary btn-sm">
            <RotateCcw size={14} /> Play again
          </Link>
        </div>
      )}

      {/* Chart Replay + What-If comparison (clearly labeled) */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: 22, letterSpacing: "-0.02em" }}>
            {showWhatIfHold ? "What if you had held?" : "Decisive moment"}
          </h2>
          {!isPractice && holdRound && (
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className={`variant-chip${!showWhatIfHold ? " active" : ""}`}
                onClick={() => setShowWhatIfHold(false)}
              >
                Actual (Banked at #1)
              </button>
              <button
                type="button"
                className={`variant-chip${showWhatIfHold ? " active" : ""}`}
                onClick={() => setShowWhatIfHold(true)}
              >
                What if: Hold instead
              </button>
            </div>
          )}
        </div>

        {showWhatIfHold && whatIfOutcome && (
          <div className="notice-banner pink">
            <span>
              <strong>What if (hypothetical):</strong> Holding your Short instead of banking at M89 would have finished{" "}
              <strong>
                #{whatIfOutcome.whatIfRank} ({formatVirtualPnl(whatIfOutcome.whatIfScore, FIXTURE_SOL_USD)})
              </strong>
              . Actual payout never changes.
            </span>
          </div>
        )}

        <div className="surface-panel" style={{ padding: 14 }}>
          <PriceChart
            tape={displayedRound.tape}
            mark={90}
            fromMark={isPractice ? 60 : 76}
            toMark={90}
            market={displayedRound.market}
            lines={[]}
            bankStamp={
              !showWhatIfHold && me.bankMark !== null && typeof actualRound.tape[me.bankMark] === "number"
                ? {
                    mark: me.bankMark,
                    priceTicks: actualRound.tape[me.bankMark]!,
                    score: me.score,
                  }
                : null
            }
            height={230}
          />
        </div>
      </section>

      {/* Final Standings */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 className="font-display" style={{ margin: 0, fontSize: 22, letterSpacing: "-0.02em" }}>
          Final standings
        </h2>
        <div style={{ borderTop: "1px solid var(--color-border-subtle)" }}>
          {sortedByRank.map(({ seat, idx, rank }) => {
            const seatAward = awards[idx] ?? 0n;
            const seatTime = timeRewards[idx] ?? 0n;
            return (
              <div
                key={`${seat.seat}-${seat.alias}`}
                className={`rule-b result-standing-row${hasPool ? " has-pool" : ""}`}
                style={{
                  background: seat.isMe ? "var(--color-surface)" : "transparent",
                }}
              >
                <span className="font-display tnum" style={{ fontSize: 18, fontWeight: 700 }}>
                  {rank === 1 && <CrownMark size={13} />}#{rank}
                </span>
                <Avatar id={avatarIdForAlias(seat.alias, idx)} alias={seat.alias} size={30} isBot={seat.isBot} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span>{seat.alias}</span>
                    {seat.isMe && <span className="pill pill-ink" style={{ fontSize: 10, padding: "1px 6px" }}>You</span>}
                    {seat.isBot && <span className="pill pill-muted" style={{ fontSize: 10, padding: "1px 6px" }}>Bot</span>}
                  </div>
                  <div className="muted-text" style={{ fontSize: 12 }}>
                    {sideArrow(seat.side)} {sideLabel(seat.side)}
                    {seat.bankMark !== null ? ` · Banked M${seat.bankMark}` : ""}
                  </div>
                </div>
                <div className="result-standing-amounts">
                  <div style={{ textAlign: "right" }}>
                    <div className={`font-mono${seat.score > 0 ? " pnl-pos" : seat.score < 0 ? " pnl-neg" : ""}`} style={{ fontWeight: 600, fontSize: 14 }}>
                      {formatVirtualPnl(seat.score, actualRound.market)}
                    </div>
                    <div className="muted-text" style={{ fontSize: 11 }}>virtual P&amp;L</div>
                  </div>
                  {hasPool && (
                    <div style={{ textAlign: "right", minWidth: 92 }}>
                      <div className="font-mono" style={{ fontWeight: 600, fontSize: 13 }}>
                        {formatTokenAmount(seatAward, actualRound.mint.decimals)} USDC
                      </div>
                      <div className="muted-text" style={{ fontSize: 11 }}>
                        incl. {formatTokenAmount(seatTime, actualRound.mint.decimals)} time
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Settlement Signatures & Next Actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, paddingTop: 4 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link to="/practice" className="btn btn-secondary">
            <RotateCcw size={15} /> Play practice
          </Link>
          {!isPractice && (
            <Link to={`/replay/${ending === "A" ? "fixture-a" : "fixture-b"}`} className="btn btn-secondary">
              Replay scrubber <ArrowRight size={15} />
            </Link>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => void copySummary()}>
            {copiedSummary ? <Check size={15} /> : <Copy size={15} />}
            {copiedSummary ? "Copied" : "Copy result"}
          </button>
        </div>
        {actualRound.signatures.finalize && (
          <a
            href={`https://explorer.solana.com/tx/${actualRound.signatures.finalize}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="font-mono muted-text"
            style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            Settlement ref (fixture) <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  );
}
