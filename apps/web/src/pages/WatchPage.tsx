import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Copy } from "lucide-react";
import { buildFixtureRoundView, diff, formatRoundEvent, isLiveRoundId, type RoundView } from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { ArenaView } from "../components/ArenaView";

/** U10 · Watch — strictly read-only public arena. Numeric IDs use live watcher; others stay on mock. */
export function WatchPage() {
  const { id = "fixture-a" } = useParams();
  if (isLiveRoundId(id)) {
    return <LiveWatchView roundId={id} />;
  }
  return <MockWatchView id={id} />;
}

function LiveWatchView({ roundId }: { roundId: string }) {
  const liveKing = useLiveKing();
  const [round, setRound] = useState<RoundView | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const prevRef = useRef<RoundView | null>(null);

  useEffect(() => {
    let active = true;
    let closeWatcher: (() => void) | null = null;
    let unsub: (() => void) | null = null;

    void liveKing
      .watch(roundId)
      .then((watcher) => {
        if (!active) {
          watcher.close();
          return;
        }
        closeWatcher = () => watcher.close();
        unsub = watcher.onRound((r) => {
          if (!active) return;
          const prev = prevRef.current;
          if (prev) {
            const evts = diff(prev, r)
              .filter((e) => e.type !== "MarkApplied")
              .map((e) => formatRoundEvent(e, r.market));
            if (evts.length > 0) setEvents((old) => [...evts.reverse(), ...old].slice(0, 4));
          }
          prevRef.current = r;
          setRound({ ...r, seats: r.seats.map((s) => ({ ...s, isMe: false })) });
        });
      })
      .catch((e: unknown) => {
        if (active) setErrorMsg(e instanceof Error ? e.message : String(e));
      });

    return () => {
      active = false;
      unsub?.();
      closeWatcher?.();
    };
  }, [liveKing, roundId]);

  const copyWatchLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  if (errorMsg) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "24px auto", padding: "0 16px" }}>
        <Link to="/rooms" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start", marginLeft: -12 }}>
          <ArrowLeft size={16} /> Rooms
        </Link>
        <div className="notice-banner danger" role="alert">
          <span><strong>Watch failed for round #{roundId}:</strong> {errorMsg}</span>
        </div>
      </div>
    );
  }

  if (!round) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "40px auto", padding: "0 16px" }}>
        <p className="font-mono muted-text">Subscribing to public state for round #{roundId}…</p>
      </div>
    );
  }

  return (
    <ArenaView
      round={round}
      plan={null}
      backTo="/rooms"
      modeBadge="Watch · Live devnet"
      roomSubtitle={`Round #${roundId}`}
      readOnly
      chartFromMark={Math.max(0, round.mark - 28)}
      chartHeight={330}
      eventFeed={events}
      isClockLive={round.phase === "live"}
      topBanner={
        round.phase === "voided" ? (
          <div className="notice-banner danger" style={{ margin: "8px 0 0" }} role="alert">
            <span><strong>Round voided:</strong> {round.voidReason ?? "unspecified"}</span>
          </div>
        ) : undefined
      }
      watchAction={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyWatchLink()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Link copied" : "Copy watch link"}
          </button>
          <Link to="/" className="btn btn-crown btn-sm">
            Play live <ArrowRight size={14} />
          </Link>
          {(round.phase === "ended" || round.phase === "settled") && (
            <Link to={`/result/${roundId}`} className="btn btn-secondary btn-sm">
              View Result
            </Link>
          )}
        </div>
      }
    />
  );
}

function MockWatchView({ id }: { id: string }) {
  const ending: "A" | "B" = id.toLowerCase().includes("b") ? "B" : "A";
  const [copied, setCopied] = useState(false);

  const [round, setRound] = useState<RoundView>(() => {
    const rv = buildFixtureRoundView({ roundId: id, ending, bank: true, mark: 84 });
    return { ...rv, seats: rv.seats.map((s) => ({ ...s, isMe: false })) };
  });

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
