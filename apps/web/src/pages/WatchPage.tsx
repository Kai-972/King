import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Check, Copy } from "lucide-react";
import { buildFixtureRoundView, diff, formatRoundEvent, type RoundView } from "../data/king";
import { ArenaView } from "../components/ArenaView";

/** U10 · Watch — strictly read-only public arena with observed pass event strip + copy link. */
export function WatchPage() {
  const { id = "fixture-a" } = useParams();
  const ending: "A" | "B" = id.toLowerCase().includes("b") ? "B" : "A";
  const [copied, setCopied] = useState(false);

  const [round, setRound] = useState<RoundView>(() => {
    const rv = buildFixtureRoundView({ roundId: id, ending, bank: true, mark: 84 });
    return { ...rv, seats: rv.seats.map((s) => ({ ...s, isMe: false })) };
  });

  // Derive observed public events between recent marks using @king/engine diff()
  const [events] = useState<string[]>(() => {
    const out: string[] = [];
    for (let m = 81; m <= 84; m++) {
      const prev = buildFixtureRoundView({ roundId: id, ending, bank: true, mark: m - 1 });
      const next = buildFixtureRoundView({ roundId: id, ending, bank: true, mark: m });
      for (const e of diff(prev, next)) {
        if (e.type !== "MarkApplied") out.push(formatRoundEvent(e, next.market));
      }
    }
    if (out.length === 0) out.push("M84 · Kai leads (+11¢ Long) · Mia #2 (+9¢ Flat)");
    return out.reverse().slice(0, 3);
  });

  useEffect(() => {
    const rv = buildFixtureRoundView({ roundId: id, ending, bank: true, mark: 84 });
    setRound({ ...rv, seats: rv.seats.map((s) => ({ ...s, isMe: false })) });
  }, [id, ending]);

  const copyWatchLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <ArenaView
      round={round}
      plan={null}
      backTo="/rooms"
      modeBadge="Watch · Read-only"
      roomSubtitle="Room V7K4"
      readOnly
      chartFromMark={65}
      chartHeight={330}
      eventFeed={events}
      watchAction={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyWatchLink()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Link copied" : "Copy watch link"}
          </button>
          <Link to="/join/V7K4" className="btn btn-primary btn-sm">
            Join next room <ArrowRight size={14} />
          </Link>
          <Link to="/practice" className="btn btn-secondary btn-sm">
            Play practice
          </Link>
        </div>
      }
    />
  );
}
