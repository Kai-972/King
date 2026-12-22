import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Play, RotateCcw } from "lucide-react";
import {
  buildFixturePlanView,
  buildFixtureRoundView,
  diff,
  formatRoundEvent,
  king,
  type PlanView,
  type Rank,
  type RoundView,
  type Side,
} from "../data/king";
import { ArenaView, type ArenaFeedback } from "../components/ArenaView";
import type { BankStampData } from "../components/PriceChart";

type VariantPreset =
  | "editable"
  | "pending"
  | "queued"
  | "missed-cutoff"
  | "armed"
  | "banked"
  | "locked"
  | "same-side"
  | "tied"
  | "reconnecting"
  | "paused";

const VARIANT_LABELS: { id: VariantPreset; label: string }[] = [
  { id: "editable", label: "Editable (00:06)" },
  { id: "pending", label: "Pending" },
  { id: "queued", label: "Queued" },
  { id: "missed-cutoff", label: "Missed cutoff" },
  { id: "armed", label: "Armed (00:03)" },
  { id: "banked", label: "Banked +10¢" },
  { id: "locked", label: "Final 3s locked" },
  { id: "same-side", label: "Same side · gap fixed" },
  { id: "tied", label: "Tied (#1, #1, #3)" },
  { id: "reconnecting", label: "Reconnecting" },
  { id: "paused", label: "Market paused" },
];

export function MatchPage() {
  const { id = "fixture-a" } = useParams();
  const isFixtureB = id.toLowerCase().includes("b");
  const ending: "A" | "B" = isFixtureB ? "B" : "A";

  const [mark, setMark] = useState(84);
  const [preset, setPreset] = useState<VariantPreset>("queued");
  const [round, setRound] = useState<RoundView>(() =>
    buildFixtureRoundView({ roundId: id, ending, bank: true, mark: 84 }),
  );
  const [plan, setPlan] = useState<PlanView>(() => buildFixturePlanView(84, true));
  const [isSending, setIsSending] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{ side?: Side; target?: Rank } | null>(null);
  const [feedback, setFeedback] = useState<ArenaFeedback | null>(null);
  const [connectionState, setConnectionState] = useState<"live" | "reconnecting" | "paused">("live");
  const [bankStamp, setBankStamp] = useState<BankStampData | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playEnding, setPlayEnding] = useState<"A" | "B">(ending);
  const [eventFeed, setEventFeed] = useState<string[]>([
    "M84 · Short + Bank at #1 queued for M87",
    "M84 · SOL/USD at $100.00 · Kai leads +11¢ Long",
  ]);
  const [rev, setRev] = useState(12);
  const timerRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  const stopPlayback = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (sendTimerRef.current !== null) window.clearTimeout(sendTimerRef.current);
    };
  }, [stopPlayback]);

  // Verify connectivity via @king/sdk client on mount
  useEffect(() => {
    let active = true;
    void king.listRounds().then(() => {
      if (active && id === "fixture-b") setPlayEnding("B");
    });
    return () => {
      active = false;
    };
  }, [id]);

  const applyPreset = useCallback(
    (next: VariantPreset) => {
      stopPlayback();
      setPreset(next);
      setIsSending(false);
      setPendingDraft(null);
      setConnectionState("live");
      setBankStamp(null);

      if (next === "editable") {
        setMark(84);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 84 }));
        setPlan({ openingSide: -1, next: null, armed: null, exitGen: 0 });
        setFeedback({ kind: "idle", message: "" });
        setEventFeed(["M84 · Edit next move before M87 cutoff"]);
      } else if (next === "queued") {
        setMark(84);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 84 }));
        setPlan(buildFixturePlanView(84, true));
        setFeedback({
          kind: "queued",
          message: "Queued · Short + Bank at #1",
          detail: "Applies at M87 boundary",
        });
        setEventFeed(["M84 · Short + Bank at #1 queued for M87"]);
      } else if (next === "pending") {
        setMark(84);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 84 }));
        setPlan({
          openingSide: -1,
          next: { boundary: 87, side: -1, target: null, revision: 11 },
          armed: null,
          exitGen: 0,
        });
        setIsSending(true);
        setPendingDraft({ side: -1, target: 1 });
        setFeedback({ kind: "pending", message: "Sending…" });
        setEventFeed(["Sending plan update to private validator…"]);
      } else if (next === "missed-cutoff") {
        setMark(86);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 86 }));
        setPlan(buildFixturePlanView(86, true));
        setFeedback({
          kind: "missed-cutoff",
          message: "Missed cutoff · kept Short + Bank at #1",
          detail: "Late tap not carried into next window",
        });
        setEventFeed(["M86 · Late edit rejected — previous plan kept"]);
      } else if (next === "armed" || next === "locked") {
        setMark(87);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 87 }));
        setPlan(buildFixturePlanView(87, true));
        setFeedback({
          kind: "queued",
          message: "Final 3s · choices locked",
          detail: "Bank at #1 armed through M90",
        });
        setEventFeed(["M87 · Final 3s locked · Bank at #1 armed"]);
      } else if (next === "banked") {
        setMark(89);
        const rv = buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 89 });
        setRound(rv);
        setPlan(buildFixturePlanView(89, true));
        setBankStamp({ mark: 89, priceTicks: 9994, score: 10 });
        setFeedback({
          kind: "banked",
          message: "Banked +10¢ · Flat",
          detail: "Next order cleared",
        });
        setEventFeed([
          "M89 · Nova banked +10¢ (#1) → Flat",
          "M88 · Nova passed Kai into #2 at $99.96",
        ]);
      } else if (next === "same-side") {
        setMark(84);
        const rv = buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 84 });
        const patched: RoundView = {
          ...rv,
          seats: rv.seats.map((s, idx) =>
            idx === 0
              ? { ...s, side: -1, score: 11 }
              : idx === 1
                ? { ...s, side: 0, score: 9 }
                : s,
          ),
        };
        setRound(patched);
        setPlan({
          openingSide: -1,
          next: { boundary: 87, side: -1, target: 2, revision: 12 },
          armed: null,
          exitGen: 0,
        });
        setFeedback({
          kind: "unreachable",
          message: "#1 Same side · gap fixed",
          detail: "Kai is also Short (+7¢ ahead). #2 at $99.94 is still reachable",
        });
        setEventFeed(["M84 · #1 blocked (same-side Kai ahead) · #2 reachable at $99.94"]);
      } else if (next === "tied") {
        setMark(84);
        const rv = buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 84 });
        const patched: RoundView = {
          ...rv,
          seats: rv.seats.map((s, idx) =>
            idx === 0 ? { ...s, side: 1, score: 9 } : idx === 1 ? { ...s, side: 0, score: 9 } : s,
          ),
        };
        setRound(patched);
        setPlan({
          openingSide: -1,
          next: { boundary: 87, side: -1, target: 1, revision: 12 },
          armed: null,
          exitGen: 0,
        });
        setFeedback({
          kind: "tied",
          message: "Tied at top (#1, #1, #3)",
          detail: "Bank at #1 needs sole lead (no tie spilling past #1)",
        });
        setEventFeed(["M84 · Kai & Mia tied for #1 at +9¢"]);
      } else if (next === "reconnecting") {
        setMark(85);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 85 }));
        setPlan(buildFixturePlanView(85, true));
        setConnectionState("reconnecting");
        setFeedback({ kind: "reconnecting", message: "Reconnecting · controls disabled" });
        setEventFeed(["Connection lost — last official mark M85 displayed"]);
      } else if (next === "paused") {
        setMark(85);
        setRound(buildFixtureRoundView({ roundId: id, ending: playEnding, bank: true, mark: 85 }));
        setPlan({ openingSide: -1, next: null, armed: null, exitGen: 0 });
        setConnectionState("paused");
        setFeedback({ kind: "paused", message: "Market paused for everyone" });
        setEventFeed(["Oracle feed paused — clock frozen, drafts cleared"]);
      }
    },
    [id, playEnding, stopPlayback],
  );

  const runPlayback = (targetEnding: "A" | "B") => {
    stopPlayback();
    setPlayEnding(targetEnding);
    setConnectionState("live");
    setIsSending(false);
    setPendingDraft(null);
    setBankStamp(null);
    setPreset("queued");
    const initRound = buildFixtureRoundView({ roundId: id, ending: targetEnding, bank: true, mark: 84 });
    setMark(84);
    setRound(initRound);
    setPlan(buildFixturePlanView(84, true));
    setFeedback({ kind: "queued", message: "Queued · Short + Bank at #1", detail: "Final 6s replay" });
    setEventFeed(["M84 · Final 6s replay started · Bank at #1 queued"]);
    setIsPlaying(true);

    let prev = initRound;
    let m = 84;
    timerRef.current = window.setInterval(() => {
      m += 1;
      const rv = buildFixtureRoundView({ roundId: id, ending: targetEnding, bank: true, mark: m });
      const pv = buildFixturePlanView(m, true);
      const events = diff(prev, rv)
        .filter((e) => e.type !== "MarkApplied")
        .map((e) => formatRoundEvent(e, rv.market));
      prev = rv;
      if (events.length > 0) {
        setEventFeed((old) => [...events.reverse(), ...old].slice(0, 6));
      }
      setMark(m);
      setRound(rv);
      setPlan(pv);
      if (m === 87) {
        setPreset("locked");
        setFeedback({ kind: "queued", message: "Final 3s · choices locked" });
      } else if (m === 89) {
        setPreset("banked");
        setBankStamp({ mark: 89, priceTicks: 9994, score: 10 });
        setFeedback({ kind: "banked", message: "Banked +10¢ · Flat", detail: "Next order cleared" });
      } else if (m >= 90) {
        stopPlayback();
      }
    }, 1150);
  };

  const submitDraftPlan = (nextSide: Side | undefined, nextTarget: Rank | undefined) => {
    if (round.nextBoundary === null || connectionState !== "live") return;
    setIsSending(true);
    setPendingDraft({ side: nextSide, target: nextTarget });
    setFeedback({ kind: "pending", message: "Sending…" });

    if (sendTimerRef.current !== null) window.clearTimeout(sendTimerRef.current);
    sendTimerRef.current = window.setTimeout(() => {
      const nextRev = rev + 1;
      setRev(nextRev);
      setIsSending(false);
      setPendingDraft(null);
      if (nextSide === undefined && nextTarget === undefined) {
        setPlan((prev) => ({ ...prev, next: null }));
        setFeedback({ kind: "idle", message: "Next move cleared" });
        setEventFeed((old) => [`M${round.mark} · Next move cleared`, ...old].slice(0, 6));
      } else {
        setPlan((prev) => ({
          ...prev,
          next: {
            boundary: round.nextBoundary ?? 87,
            side: nextSide ?? null,
            target: nextTarget ?? null,
            revision: nextRev,
          },
        }));
        const sideText =
          nextSide === 1 ? "Long" : nextSide === -1 ? "Short" : nextSide === 0 ? "Flat" : "";
        const targetText = nextTarget ? `Bank at #${nextTarget}` : "";
        const joined = [sideText, targetText].filter(Boolean).join(" + ");
        setFeedback({
          kind: "queued",
          message: `Queued · ${joined}`,
          detail: `M${round.nextBoundary} boundary`,
        });
        setEventFeed((old) => [`M${round.mark} · Ack #${nextRev}: ${joined}`, ...old].slice(0, 6));
        setPreset("queued");
      }
    }, 220);
  };

  const handleSelectSide = (side: Side) => {
    const prevSide = plan.next?.side;
    const prevTarget = plan.next?.target ?? undefined;
    if (side === 0) {
      submitDraftPlan(0, undefined);
      return;
    }
    submitDraftPlan(side, prevSide === side ? prevTarget : undefined);
  };

  const handleSelectTarget = (rank: Rank) => {
    const me = round.seats.find((s) => s.isMe);
    const effectiveSide = plan.next?.side ?? me?.side ?? 0;
    if (effectiveSide === 0) {
      setFeedback({
        kind: "flat-needs-side",
        message: "Choose Long or Short first",
        detail: "Bank orders need an exposed direction",
      });
      return;
    }
    if (plan.next?.target === rank) {
      submitDraftPlan(plan.next?.side ?? undefined, undefined);
      return;
    }
    submitDraftPlan(plan.next?.side ?? effectiveSide, rank);
  };

  return (
    <ArenaView
      round={round}
      plan={plan}
      backTo="/"
      modeBadge="Replay · Recorded market"
      roomSubtitle="Room V7K4 · Friday close"
      isSending={isSending}
      pendingDraft={pendingDraft}
      feedback={feedback}
      bankStamp={bankStamp}
      connectionState={connectionState}
      chartFromMark={65}
      chartHeight={310}
      eventFeed={eventFeed}
      isClockLive={isPlaying}
      onSelectSide={handleSelectSide}
      onSelectTarget={handleSelectTarget}
      onClearPlan={() => submitDraftPlan(undefined, undefined)}
      onRejoin={() => applyPreset("editable")}
      footerSlot={
        <section className="replay-controls" aria-label="Replay controls and arena states">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className="section-label" style={{ color: "var(--color-ink)" }}>
                Replay controls (fixture M65–M90)
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => runPlayback("A")}>
                <Play size={14} /> {isPlaying && playEnding === "A" ? "Restart A" : "Play to Bell A"}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => runPlayback("B")}>
                <Play size={14} /> Play to Bell B
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyPreset("editable")}>
                <RotateCcw size={14} /> Reset 00:06
              </button>
              <Link to={`/replay/${playEnding === "A" ? "fixture-a" : "fixture-b"}`} className="btn btn-ghost btn-sm">
                Full scrubber →
              </Link>
            </div>

            {mark >= 90 && (
              <Link
                to={`/result/${playEnding === "A" ? "fixture-a" : "fixture-b"}`}
                className="btn btn-crown btn-sm"
              >
                View Result ({playEnding === "A" ? "Win +1¢" : "Loss −1¢"})
              </Link>
            )}
          </div>

          <div className="chip-scroll" role="group" aria-label="Inspect arena state">
            {VARIANT_LABELS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => applyPreset(v.id)}
                className={`variant-chip${preset === v.id ? " active" : ""}`}
                aria-pressed={preset === v.id}
              >
                {v.label}
              </button>
            ))}
          </div>
        </section>
      }
    />
  );
}
