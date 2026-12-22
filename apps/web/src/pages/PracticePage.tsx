import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pause, Play, RotateCcw } from "lucide-react";
import {
  competitionRanks,
  createPracticeRound,
  DEMO_MINT,
  diff,
  FIXTURE_SOL_USD,
  formatRoundEvent,
  MARKS,
  type EngineState,
  type PlanView,
  type PracticeRound,
  type Rank,
  type RoundView,
  type Side,
} from "../data/king";
import { loadLocalProfile } from "../lib/format";
import { saveLocalHistoryEntry } from "../lib/history";
import { ArenaView, type ArenaFeedback } from "../components/ArenaView";
import type { BankStampData } from "../components/PriceChart";

function toRoundView(state: EngineState, practice: PracticeRound): RoundView {
  const tape: (number | null)[] = Array.from({ length: MARKS + 1 }, (_, i) =>
    i <= state.mark ? (state.tape[i] ?? null) : null,
  );
  return {
    roundId: "practice",
    phase: state.ended ? "ended" : "live",
    layer: "base",
    source: "simulated",
    capacity: state.seats.length,
    seats: state.seats.map((s, idx) => ({
      ...s,
      wallet: null,
      isMe: idx === practice.humanSeat,
    })),
    market: FIXTURE_SOL_USD,
    mark: state.mark,
    marksTotal: 90,
    priceTicks: state.lastPrice,
    anchorTicks: state.tape[0] ?? 10000,
    tape,
    openingDeadline: null,
    t0: null,
    nextBoundary: practice.nextBoundary(),
    pool: 0n,
    mint: DEMO_MINT,
    estTimeReward: state.seats.map(() => 0n),
    awards: null,
    voidReason: null,
    signatures: {},
  };
}

export function PracticePage() {
  const navigate = useNavigate();
  const profile = useMemo(() => loadLocalProfile(), []);

  const createNew = useCallback(
    (s: number) => {
      const p = createPracticeRound({
        seats: 4,
        tape: "random",
        seed: s,
        humanSeat: 0,
        aliases: [profile.alias || "Nova", "Trend bot", "Contrarian bot", "Flipper bot"],
      });
      p.submitOpening(1);
      p.start();
      return p;
    },
    [profile.alias],
  );

  const practiceRef = useRef<PracticeRound>(createNew(Date.now() & 0xfffffff));
  const [engine, setEngine] = useState<EngineState>(() => practiceRef.current.state());
  const [speed, setSpeed] = useState<1 | 3>(1);
  const [running, setRunning] = useState(true);
  const [feedback, setFeedback] = useState<ArenaFeedback | null>(null);
  const [lastBankStamp, setLastBankStamp] = useState<BankStampData | null>(null);
  const [eventFeed, setEventFeed] = useState<string[]>([
    "M0 · Local practice started vs 3 bots (no prize)",
  ]);
  const savedResultRef = useRef(false);

  const restart = useCallback(() => {
    practiceRef.current = createNew((Date.now() & 0xfffffff) + Math.floor(Math.random() * 999));
    savedResultRef.current = false;
    setEngine(practiceRef.current.state());
    setFeedback(null);
    setLastBankStamp(null);
    setEventFeed(["M0 · New practice round started vs 3 bots (no prize)"]);
    setRunning(true);
  }, [createNew]);

  useEffect(() => {
    if (!running || engine.ended) return;
    const interval = window.setInterval(() => {
      const prevRv = toRoundView(practiceRef.current.state(), practiceRef.current);
      const res = practiceRef.current.step();
      const nextRv = toRoundView(res.state, practiceRef.current);
      const evts = diff(prevRv, nextRv)
        .filter((e) => e.type !== "MarkApplied")
        .map((e) => formatRoundEvent(e, FIXTURE_SOL_USD));

      if (evts.length > 0) {
        setEventFeed((old) => [...evts.reverse(), ...old].slice(0, 6));
      }

      if (res.banked.includes(practiceRef.current.humanSeat)) {
        const me = res.state.seats[practiceRef.current.humanSeat]!;
        setLastBankStamp({ mark: res.mark, priceTicks: res.priceTicks, score: me.score });
        setFeedback({
          kind: "banked",
          message: `Banked ${me.score > 0 ? `+${me.score}¢` : `${me.score}¢`} · Flat`,
          detail: "Next order cleared",
        });
      }

      setEngine(res.state);

      if (res.ended) {
        setRunning(false);
        if (!savedResultRef.current) {
          savedResultRef.current = true;
          const ranks = competitionRanks(res.state.seats.map((s) => s.score));
          const me = res.state.seats[0]!;
          saveLocalHistoryEntry({
            id: `practice-${Date.now()}`,
            timestamp: Date.now(),
            mode: "practice",
            code: "SOLO",
            label: "Solo practice vs 3 bots",
            rank: ranks[0] ?? 1,
            seats: res.state.seats.length,
            scoreTicks: me.score,
            market: FIXTURE_SOL_USD,
            bankMark: me.bankMark,
            href: "/practice",
          });
        }
      }
    }, speed === 1 ? 1000 : 340);
    return () => window.clearInterval(interval);
  }, [running, engine.ended, speed]);

  const roundView = useMemo(
    () => toRoundView(engine, practiceRef.current),
    [engine],
  );

  const planView: PlanView = useMemo(() => {
    const q = practiceRef.current.humanPlan();
    const a = engine.armed[0] ?? null;
    return {
      openingSide: 1,
      next: q ? { boundary: q.boundary, side: q.side, target: q.target, revision: q.revision } : null,
      armed: a ? { target: a.target, untilMark: a.untilMark } : null,
      exitGen: engine.exitGen[0] ?? 0,
    };
  }, [engine]);

  const handleSide = (side: Side) => {
    const prev = practiceRef.current.humanPlan();
    const ack =
      side === 0
        ? practiceRef.current.submitPlan({ side: 0 })
        : practiceRef.current.submitPlan({
            side,
            ...(prev?.side === side && prev.target ? { target: prev.target } : {}),
          });
    if (ack.ok) {
      setEngine(practiceRef.current.state());
      const lbl = side === 1 ? "Long" : side === -1 ? "Short" : "Flat";
      setFeedback({ kind: "queued", message: `Queued · ${lbl}`, detail: `M${ack.boundary}` });
    }
  };

  const handleTarget = (rank: Rank) => {
    const prev = practiceRef.current.humanPlan();
    const me = engine.seats[0];
    const effSide = prev?.side ?? me?.side ?? 0;
    if (effSide === 0) {
      setFeedback({
        kind: "flat-needs-side",
        message: "Choose Long or Short first",
        detail: "Bank orders need an exposed side",
      });
      return;
    }
    const ack =
      prev?.target === rank
        ? practiceRef.current.submitPlan({ side: prev.side ?? effSide })
        : practiceRef.current.submitPlan({ side: effSide, target: rank });
    if (ack.ok) {
      setEngine(practiceRef.current.state());
      if (prev?.target === rank) {
        setFeedback({ kind: "idle", message: "Target removed" });
      } else {
        setFeedback({ kind: "queued", message: `Queued · Bank at #${rank}`, detail: `M${ack.boundary}` });
      }
    }
  };

  const handleClear = () => {
    const ack = practiceRef.current.submitPlan({});
    if (ack.ok) {
      setEngine(practiceRef.current.state());
      setFeedback({ kind: "idle", message: "Next move cleared" });
    }
  };

  return (
    <ArenaView
      round={roundView}
      plan={planView}
      backTo="/"
      modeBadge="Practice · Sim vs bots"
      roomSubtitle="No prize"
      feedback={feedback}
      bankStamp={lastBankStamp}
      chartFromMark={Math.max(0, engine.mark - 28)}
      chartHeight={310}
      eventFeed={eventFeed}
      isClockLive={running && !engine.ended}
      onSelectSide={handleSide}
      onSelectTarget={handleTarget}
      onClearPlan={handleClear}
      footerSlot={
        <section className="replay-controls" aria-label="Practice controls">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={engine.ended}
                onClick={() => setRunning((r) => !r)}
              >
                {running ? <Pause size={14} /> : <Play size={14} />}
                {running ? "Pause" : "Resume"}
              </button>
              <button type="button" className={`variant-chip${speed === 1 ? " active" : ""}`} onClick={() => setSpeed(1)}>
                1× speed
              </button>
              <button type="button" className={`variant-chip${speed === 3 ? " active" : ""}`} onClick={() => setSpeed(3)}>
                3× speed
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={restart}>
                <RotateCcw size={14} /> New round
              </button>
            </div>

            {engine.ended && (
              <button
                type="button"
                className="btn btn-crown btn-sm"
                onClick={() => navigate("/result/practice", { state: { round: roundView } })}
              >
                View Result
              </button>
            )}
          </div>
          <div className="muted-text" style={{ fontSize: 12 }}>
            Powered by @king/engine createPracticeRound vs Trend, Contrarian, and Flipper bots. Completed runs save locally to History.
          </div>
        </section>
      }
    />
  );
}
