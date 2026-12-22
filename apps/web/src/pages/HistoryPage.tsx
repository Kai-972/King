import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { FIXTURE_SOL_USD } from "../data/king";
import { formatVirtualPnl } from "../lib/format";
import { clearLocalHistory, loadLocalHistory, type LocalHistoryEntry } from "../lib/history";

const RECORDED_HISTORY: LocalHistoryEntry[] = [
  {
    id: "fixture-a-rec",
    timestamp: 1734860000000,
    mode: "recorded",
    code: "V7K4",
    label: "Friday close · Ending A (Banked M89)",
    rank: 1,
    seats: 4,
    scoreTicks: 10,
    market: FIXTURE_SOL_USD,
    bankMark: 89,
    href: "/replay/fixture-a",
  },
  {
    id: "fixture-b-rec",
    timestamp: 1734856400000,
    mode: "recorded",
    code: "V7K4",
    label: "Friday close · Ending B (Banked M89)",
    rank: 2,
    seats: 4,
    scoreTicks: 10,
    market: FIXTURE_SOL_USD,
    bankMark: 89,
    href: "/replay/fixture-b",
  },
];

/** U15 · Local device History (no DB — localStorage practice runs + canonical recorded fixtures). */
export function HistoryPage() {
  const [filter, setFilter] = useState<"all" | "practice" | "recorded">("all");
  const [localRuns, setLocalRuns] = useState<LocalHistoryEntry[]>(() => loadLocalHistory());

  const items = useMemo(() => {
    const all = [...localRuns, ...RECORDED_HISTORY];
    if (filter === "all") return all;
    return all.filter((i) => i.mode === filter);
  }, [localRuns, filter]);

  return (
    <div className="page-stack" style={{ maxWidth: 920, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <span className="pill pill-muted" style={{ marginBottom: 8 }}>
            Device-local · No off-chain DB
          </span>
          <h1 className="page-title">History</h1>
          <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
            Stores up to 20 completed practice runs in this browser, alongside the canonical recorded fixtures.
          </p>
        </div>

        {localRuns.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              clearLocalHistory();
              setLocalRuns([]);
            }}
          >
            <Trash2 size={14} /> Clear practice history
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(["all", "practice", "recorded"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`variant-chip${filter === tab ? " active" : ""}`}
            onClick={() => setFilter(tab)}
          >
            {tab === "all" ? "All" : tab === "practice" ? "Practice" : "Recorded"}
          </button>
        ))}
      </div>

      <div style={{ borderTop: "1px solid var(--color-border-control)" }}>
        {items.length === 0 ? (
          <div style={{ padding: "32px 0", display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
            <span className="muted-text">No local practice rounds yet. Play one to record it here.</span>
            <Link to="/practice" className="btn btn-crown btn-sm">
              Start solo practice <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rule-b"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "16px 4px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="font-display" style={{ fontSize: 18, fontWeight: 700 }}>
                    #{item.rank}/{item.seats} · {item.label}
                  </span>
                  <span className={`pill${item.mode === "recorded" ? " pill-ink" : " pill-pink"}`}>
                    {item.mode === "recorded" ? "Recorded" : "Practice"}
                  </span>
                </div>
                <div className="font-mono muted-text" style={{ fontSize: 11.5 }}>
                  {item.code} · {item.bankMark !== null ? `Banked M${item.bankMark}` : "Held to bell"} ·{" "}
                  {item.mode === "recorded" ? "Illustrative fixture" : "No prize"}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span
                  className={`font-mono${item.scoreTicks > 0 ? " pnl-pos" : item.scoreTicks < 0 ? " pnl-neg" : ""}`}
                  style={{ fontWeight: 700, fontSize: 15 }}
                >
                  {formatVirtualPnl(item.scoreTicks, item.market)}
                </span>
                <Link to={item.href} className="btn btn-secondary btn-sm">
                  {item.mode === "recorded" ? "Replay" : "Play again"}
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
