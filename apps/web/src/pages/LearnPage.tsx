import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import {
  buildFixtureRoundView,
  competitionRanks,
  linesFor,
} from "../data/king";
import { formatPrice, formatTokenAmount, formatVirtualPnl } from "../lib/format";
import { CrownMark } from "../components/Brand";
import { PriceChart } from "../components/PriceChart";

type Choice = "bank" | "hold";
type Ending = "A" | "B";

export function LearnPage() {
  const [ending, setEnding] = useState<Ending>("A");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [mark, setMark] = useState(87);
  const [isStepping, setIsStepping] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsStepping(false);
  };

  useEffect(() => () => clearTimer(), []);

  const round = useMemo(
    () =>
      buildFixtureRoundView({
        roundId: ending === "A" ? "fixture-a" : "fixture-b",
        ending,
        bank: choice === "hold" ? false : true,
        mark,
      }),
    [ending, choice, mark],
  );

  const altRoundAtBell = useMemo(
    () =>
      buildFixtureRoundView({
        roundId: "alt",
        ending,
        bank: choice === "hold" ? true : false,
        mark: 90,
      }),
    [ending, choice],
  );

  const meIdx = round.seats.findIndex((s) => s.isMe);
  const me = round.seats[meIdx]!;
  const scores = round.seats.map((s) => s.score);
  const ranks = competitionRanks(scores);
  const myRank = ranks[meIdx] ?? 3;

  const lines = useMemo(() => {
    if (mark >= 89 && choice === "bank") return [];
    if (mark >= 90 || round.priceTicks === null) return [];
    return linesFor(
      { seats: round.seats, priceTicks: round.priceTicks },
      meIdx,
      -1,
      1,
    );
  }, [mark, choice, round.seats, round.priceTicks, meIdx]);

  const handleChoose = (c: Choice) => {
    clearTimer();
    setChoice(c);
    setMark(87);
    setIsStepping(true);
    let m = 87;
    timerRef.current = window.setInterval(() => {
      m += 1;
      setMark(m);
      if (m >= 90) {
        clearTimer();
      }
    }, 950);
  };

  const reset = () => {
    clearTimer();
    setChoice(null);
    setMark(87);
  };

  const isDone = choice !== null && mark === 90;
  const altMe = altRoundAtBell.seats[meIdx]!;
  const altRanks = competitionRanks(altRoundAtBell.seats.map((s) => s.score));
  const altMyRank = altRanks[meIdx] ?? 3;

  const outcomeHeadline = useMemo(() => {
    if (!isDone) return "";
    if (ending === "A" && choice === "bank") return "You won by 1¢.";
    if (ending === "A" && choice === "hold") return "Mia won. Holding cost you #1.";
    if (ending === "B" && choice === "bank") return "Leo won by 1¢ even after your bank.";
    return "You won by 3¢ by holding.";
  }, [isDone, ending, choice]);

  const outcomeExplain = useMemo(() => {
    if (!isDone) return "";
    if (ending === "A" && choice === "bank") {
      return "At $99.94 your Bank at #1 fired and froze +10¢. SOL bounced to $99.97 at the bell, leaving Mia at +9¢ and you #1.";
    }
    if (ending === "A" && choice === "hold") {
      return "You passed Kai and Mia at $99.94 (+10¢), but without Bank your Short stayed open through the bounce to $99.97 (−3¢).";
    }
    if (ending === "B" && choice === "bank") {
      return "Banking locked +10¢ safely, but Leo stayed Short as SOL dropped another 4¢ to $99.90 and finished at +11¢.";
    }
    return "SOL kept falling to $99.90. Holding your Short earned +4¢ more than banking, finishing at +14¢ ahead of Leo (+11¢).";
  }, [isDone, ending, choice]);

  return (
    <div className="page-stack" style={{ maxWidth: 880, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <Link to="/" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Back
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="pill pill-ink">Replay · Recorded market</span>
          <span className="pill pill-muted">No wallet needed</span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="page-title">Try the finish</h1>
        <p className="muted-text" style={{ margin: 0, fontSize: 16, maxWidth: 620 }}>
          Three seconds left on SOL/USD. You are <strong style={{ color: "var(--color-ink)" }}>Short</strong> at{" "}
          <strong style={{ color: "var(--color-ink)" }}>+4¢</strong>, so your score rises as SOL falls.{" "}
          <span style={{ color: "var(--color-rank-ink)", fontWeight: 600 }}>#2 is at $99.96</span> and{" "}
          <span style={{ color: "var(--color-crown-ink)", fontWeight: 600 }}>sole #1 is at $99.94</span>.
        </p>
      </div>

      {/* Ending selector */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className="section-label" style={{ marginRight: 4 }}>Market ending:</span>
        <button
          type="button"
          className={`btn btn-sm${ending === "A" ? " btn-primary" : " btn-secondary"}`}
          onClick={() => {
            clearTimer();
            setEnding("A");
            if (choice) setMark(90);
          }}
        >
          Ending A (reverses to $99.97)
        </button>
        <button
          type="button"
          className={`btn btn-sm${ending === "B" ? " btn-primary" : " btn-secondary"}`}
          onClick={() => {
            clearTimer();
            setEnding("B");
            if (choice) setMark(90);
          }}
        >
          Ending B (continues to $99.90)
        </button>
      </div>

      {/* Interactive Chart Card */}
      <div className="surface-panel" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <span className="font-mono" style={{ fontSize: 22, fontWeight: 600 }}>
              {formatPrice(round.priceTicks, round.market)}
            </span>
            <span className="muted-text font-mono" style={{ fontSize: 13 }}>
              {mark === 90 ? "Bell (M90)" : `00:0${90 - mark} left (M${mark})`}
            </span>
          </div>
          <div className="font-display" style={{ fontSize: 20, fontWeight: 700 }}>
            #{myRank} · {formatVirtualPnl(me.score, round.market)}
            <span className="muted-text" style={{ fontSize: 13, fontWeight: 500, marginLeft: 6 }}>
              {me.side === 0 ? "Flat" : "Short"}
            </span>
          </div>
        </div>

        <PriceChart
          tape={round.tape}
          mark={mark}
          fromMark={78}
          toMark={90}
          market={round.market}
          lines={lines}
          armedTargetRank={choice === "bank" && mark < 89 ? 1 : null}
          bankStamp={
            choice === "bank" && mark >= 89
              ? { mark: 89, priceTicks: 9994, score: 10 }
              : null
          }
          height={260}
        />

        {/* Compact standings row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 8,
            paddingTop: 10,
            borderTop: "1px solid var(--color-border-subtle)",
          }}
        >
          {round.seats.map((s, idx) => (
            <div
              key={s.alias}
              style={{
                padding: "8px 10px",
                borderRadius: 0,
                background: s.isMe ? "var(--color-surface-muted)" : "var(--color-paper)",
                border: s.isMe ? "1px solid var(--color-orange)" : "1px solid var(--color-border-subtle)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 13,
              }}
            >
              <span style={{ fontWeight: s.isMe ? 700 : 500 }}>
                {ranks[idx] === 1 && <CrownMark size={12} />} #{ranks[idx]} {s.isMe ? "You" : s.alias}
              </span>
              <span className={`font-mono${s.score > 0 ? " pnl-pos" : ""}`} style={{ fontWeight: 600 }}>
                {formatVirtualPnl(s.score, round.market)}
              </span>
            </div>
          ))}
        </div>

        {/* Decision Controls */}
        {choice === null ? (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 6 }}>
            <button
              type="button"
              className="btn btn-crown"
              style={{ flex: "1 1 200px" }}
              onClick={() => handleChoose("bank")}
            >
              <CrownMark size={15} /> Bank at #1 ($99.94)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: "1 1 200px" }}
              onClick={() => handleChoose("hold")}
            >
              Hold my short to the bell
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 6 }}>
            {isStepping && (
              <div className="notice-banner">
                <span>
                  Playing official marks…{" "}
                  {mark === 88
                    ? "$99.96: You pass Kai into #2. Crown remains $99.94."
                    : mark === 89
                      ? choice === "bank"
                        ? "$99.94: Sole #1! Banked +10¢ · Flat."
                        : "$99.94: Sole #1 (+10¢). Still Short!"
                      : "Final window active."}
                </span>
              </div>
            )}

            {isDone && (
              <div className={`notice-banner${myRank === 1 ? " warn" : " pink"}`} style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                <div className="font-display" style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.025em" }}>
                  {outcomeHeadline}
                </div>
                <p style={{ margin: 0, fontSize: 14 }}>{outcomeExplain}</p>
                <div className="font-mono" style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                  What if you had {choice === "bank" ? "held" : "banked"}? You would have finished{" "}
                  <strong>
                    #{altMyRank} ({formatVirtualPnl(altMe.score, round.market)})
                  </strong>
                  . Simulated prize in fixture:{" "}
                  {formatTokenAmount(round.awards?.[meIdx] ?? 0n, round.mint.decimals)} test USDC · no cash value.
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleChoose(choice === "bank" ? "hold" : "bank")}
              >
                Try {choice === "bank" ? "Hold my short" : "Bank at #1"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={reset}
              >
                <RotateCcw size={14} /> Reset M87
              </button>
              {isDone && (
                <Link to="/practice" className="btn btn-primary btn-sm" style={{ marginLeft: "auto" }}>
                  Play full 90s practice <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <Link to={`/result/${ending === "A" ? "fixture-a" : "fixture-b"}`} className="btn btn-secondary btn-sm">
          See full Result poster ({ending})
        </Link>
        <Link to="/match/fixture-a" className="btn btn-ghost btn-sm">
          Explore all arena states <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
