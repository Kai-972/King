import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, SkipForward } from "lucide-react";
import {
  buildFixtureRoundView,
  competitionRanks,
  diff,
  FIXTURE_ME,
  formatRoundEvent,
  getCanonicalWhatIf,
  MARKS,
} from "../data/king";
import { formatPrice, formatTokenAmount, formatVirtualPnl, sideArrow, sideLabel } from "../lib/format";
import { CrownMark } from "../components/Brand";
import { PriceChart } from "../components/PriceChart";

/** U12 · Replay — M0–M90 interactive mark scrubber with real @king/engine whatIf() overlay. */
export function ReplayPage() {
  const { id = "fixture-a" } = useParams();
  const [ending, setEnding] = useState<"A" | "B">(id.toLowerCase().includes("b") ? "B" : "A");
  const [mark, setMark] = useState(84);
  const [playing, setPlaying] = useState(false);
  const [showWhatIf, setShowWhatIf] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    timerRef.current = window.setInterval(() => {
      setMark((m) => {
        if (m >= MARKS) {
          setPlaying(false);
          return MARKS;
        }
        return m + 1;
      });
    }, 550);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [playing]);

  const round = useMemo(
    () =>
      buildFixtureRoundView({
        roundId: id,
        ending,
        bank: !showWhatIf,
        mark,
      }),
    [id, ending, showWhatIf, mark],
  );

  const actualBell = useMemo(
    () => buildFixtureRoundView({ roundId: id, ending, bank: true, mark: 90 }),
    [id, ending],
  );

  const whatIfOutcome = useMemo(() => getCanonicalWhatIf(ending), [ending]);

  const ranks = useMemo(() => competitionRanks(round.seats.map((s) => s.score)), [round.seats]);
  const sorted = useMemo(
    () =>
      round.seats
        .map((s, idx) => ({ seat: s, idx, rank: ranks[idx] ?? round.seats.length }))
        .sort((a, b) => a.rank - b.rank || a.idx - b.idx),
    [round.seats, ranks],
  );

  // Events up to current mark
  const events = useMemo(() => {
    const out: string[] = [];
    const start = Math.max(1, mark - 8);
    for (let m = start; m <= mark; m++) {
      const prev = buildFixtureRoundView({ roundId: id, ending, bank: !showWhatIf, mark: m - 1 });
      const next = buildFixtureRoundView({ roundId: id, ending, bank: !showWhatIf, mark: m });
      for (const e of diff(prev, next)) {
        if (e.type !== "MarkApplied") out.push(formatRoundEvent(e, next.market));
      }
    }
    return out.reverse().slice(0, 5);
  }, [id, ending, showWhatIf, mark]);

  const actualMe = actualBell.seats[FIXTURE_ME]!;
  const actualMeAward = actualBell.awards?.[FIXTURE_ME] ?? 0n;

  return (
    <div className="page-stack" style={{ maxWidth: 1080, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <Link to={`/result/${ending === "A" ? "fixture-a" : "fixture-b"}`} className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Result
        </Link>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-ink">Replay · Recorded market</span>
          <button
            type="button"
            className={`variant-chip${ending === "A" ? " active" : ""}`}
            onClick={() => setEnding("A")}
          >
            Ending A
          </button>
          <button
            type="button"
            className={`variant-chip${ending === "B" ? " active" : ""}`}
            onClick={() => setEnding("B")}
          >
            Ending B
          </button>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 className="page-title">
            Replay <em>tape</em>
          </h1>
          <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
            Scrub all 90 official marks. Toggle <strong>What if</strong> to compare holding instead of banking at M89 (actual payout never changes).
          </p>
        </div>

        {/* Actual result pinned summary */}
        <div className="surface-panel" style={{ padding: "10px 14px", borderLeft: "3px solid var(--color-orange)" }}>
          <div className="section-label">Actual bell result (pinned)</div>
          <div className="font-mono" style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
            {ending === "A" ? "#1 · Won by 1¢" : "#2 · Leo won by 1¢"} · {formatVirtualPnl(actualMe.score, actualBell.market)} ·{" "}
            {formatTokenAmount(actualMeAward, actualBell.mint.decimals)} test USDC
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, alignItems: "start" }}>
        {/* Left: Chart + Scrubber */}
        <div style={{ gridColumn: "span 2", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="surface-panel" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span className="font-mono" style={{ fontSize: 22, fontWeight: 700 }}>
                  {formatPrice(round.priceTicks, round.market)}
                </span>
                <span className="font-mono muted-text" style={{ fontSize: 12 }}>
                  M{mark}/90 · {mark === 90 ? "BELL" : `-${90 - mark}s`}
                </span>
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className={`variant-chip${!showWhatIf ? " active" : ""}`}
                  onClick={() => setShowWhatIf(false)}
                >
                  Actual (Bank M89)
                </button>
                <button
                  type="button"
                  className={`variant-chip${showWhatIf ? " active" : ""}`}
                  onClick={() => setShowWhatIf(true)}
                >
                  What if: Hold
                </button>
              </div>
            </div>

            {showWhatIf && (
              <div className="notice-banner pink">
                <span>
                  <strong>What if (hypothetical):</strong> Holding Short past M89 scores{" "}
                  <strong>
                    {formatVirtualPnl(whatIfOutcome.whatIfScore, round.market)} (#{whatIfOutcome.whatIfRank})
                  </strong>{" "}
                  instead of {formatVirtualPnl(whatIfOutcome.actualScore, round.market)} (#{whatIfOutcome.actualRank}).
                </span>
              </div>
            )}

            <PriceChart
              tape={round.tape}
              mark={mark}
              fromMark={Math.max(0, Math.min(60, mark - 25))}
              toMark={Math.max(90, mark)}
              market={round.market}
              lines={[]}
              anchorTicks={round.anchorTicks}
              bankStamp={
                !showWhatIf && mark >= 89
                  ? { mark: 89, priceTicks: 9994, score: 10 }
                  : null
              }
              height={290}
            />

            {/* Mark Scrubber */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
              <input
                type="range"
                className="king-scrubber"
                min={0}
                max={MARKS}
                value={mark}
                aria-label="Replay mark scrubber"
                onChange={(e) => {
                  setPlaying(false);
                  setMark(Number(e.target.value));
                }}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    if (mark >= MARKS) setMark(0);
                    setPlaying((p) => !p);
                  }}
                >
                  {playing ? <Pause size={14} /> : <Play size={14} />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={mark <= 0}
                  onClick={() => { setPlaying(false); setMark((m) => Math.max(0, m - 1)); }}
                  aria-label="Previous mark"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={mark >= MARKS}
                  onClick={() => { setPlaying(false); setMark((m) => Math.min(MARKS, m + 1)); }}
                  aria-label="Next mark"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setPlaying(false); setMark(0); }}
                >
                  M0 Open
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setPlaying(false); setMark(87); }}
                >
                  <SkipForward size={14} /> M87 Finish
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => { setPlaying(false); setMark(90); }}
                >
                  M90 Bell
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Standings snapshot + Event tape */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="surface-panel" style={{ padding: 14 }}>
            <div className="section-label" style={{ paddingBottom: 8, borderBottom: "1px solid var(--color-border-subtle)" }}>
              Standings at M{mark}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 8 }}>
              {sorted.map(({ seat, rank }) => (
                <div
                  key={seat.seat}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 6px",
                    borderBottom: "1px solid var(--color-border-subtle)",
                    background: seat.isMe ? "var(--color-surface-muted)" : "transparent",
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: seat.isMe ? 700 : 500 }}>
                    {rank === 1 && <CrownMark size={12} />} #{rank} {seat.alias}{" "}
                    <span className="font-mono muted-text" style={{ fontSize: 11 }}>
                      {sideArrow(seat.side)} {sideLabel(seat.side)}
                    </span>
                  </span>
                  <span className={`font-mono${seat.score > 0 ? " pnl-pos" : seat.score < 0 ? " pnl-neg" : ""}`} style={{ fontWeight: 700, fontSize: 13 }}>
                    {formatVirtualPnl(seat.score, round.market)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-panel" style={{ padding: 14 }}>
            <div className="section-label" style={{ paddingBottom: 8, borderBottom: "1px solid var(--color-border-subtle)" }}>
              Event tape (diff)
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, fontFamily: "var(--font-mono)", fontSize: 11.5 }}>
              {events.length === 0 ? (
                <span className="muted-text">No side/bank events in the last 8 marks.</span>
              ) : (
                events.map((e, i) => (
                  <div key={`${i}-${e}`} style={{ color: i === 0 ? "var(--color-ink)" : "var(--color-text-secondary)" }}>
                    {e}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
