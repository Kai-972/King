import React, { useMemo, useState } from "react";
import type { Line, MarketSpec } from "../data/king";
import { formatPrice, formatVirtualPnl } from "../lib/format";

export interface BankStampData {
  mark: number;
  priceTicks: number;
  score: number;
}

export interface PriceChartProps {
  tape: readonly (number | null)[];
  mark: number;
  fromMark?: number;
  toMark?: number;
  market: MarketSpec;
  lines?: readonly Line[];
  previewLine?: Line | null;
  armedTargetRank?: number | null;
  bankStamp?: BankStampData | null;
  anchorTicks?: number | null;
  height?: number;
  mini?: boolean;
  summary?: string;
}

function useCompactWidth(breakpoint = 640): boolean {
  const [compact, setCompact] = React.useState(() =>
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false,
  );
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpoint]);
  return compact;
}

const COLORS = {
  obsidian: "#0B0908",
  ivory: "#F5EFE6",
  chartBg: "#0F0C0B",
  grid: "#231E1B",
  border: "#3A322D",
  reticle: "#6E635A",
  textSecondary: "#A89D94",
  orange: "#FF6D24",
  orangeLine: "#FF8240",
  pink: "#FF8FC6",
  pinkLine: "#FF9ECD",
  finalZone: "#1A1513",
};

interface ResolvedLine {
  line: Line;
  rawY: number;
  labelY: number;
  clamped: "above" | "below" | null;
  tagText: string;
  isCrown: boolean;
  isPreview: boolean;
}

function tagLabelForLine(
  line: Line,
  priceTicks: number,
  market: MarketSpec,
  armedTargetRank: number | null,
  clamped: "above" | "below" | null,
): { text: string; isCrown: boolean } {
  const lower = line.label.toLowerCase();
  const arrow = clamped === "above" ? "↑ " : clamped === "below" ? "↓ " : "";
  if (lower.includes("ties you")) {
    return { text: `${arrow}TIE #1 ${formatPrice(priceTicks, market)}`, isCrown: false };
  }
  if (lower.includes("takes #1")) {
    return { text: `${arrow}LOSE #1 ${formatPrice(priceTicks, market)}`, isCrown: true };
  }
  const armedPrefix = armedTargetRank !== null && line.rank === armedTargetRank ? "ARMED " : "";
  return {
    text: `${armedPrefix}${arrow}#${line.rank}  ${formatPrice(priceTicks, market)}`,
    isCrown: line.kind === "crown",
  };
}

export function PriceChart({
  tape,
  mark,
  fromMark,
  toMark = 90,
  market,
  lines = [],
  previewLine = null,
  armedTargetRank = null,
  bankStamp = null,
  anchorTicks = null,
  height = 300,
  mini = false,
  summary,
}: PriceChartProps) {
  const isCompact = useCompactWidth(640);
  const [hoverMark, setHoverMark] = useState<number | null>(null);

  const startMark = fromMark ?? Math.max(0, mark - 25);
  const endMark = Math.max(toMark, startMark + 6);
  const spanMarks = endMark - startMark;

  const vbWidth = mini ? 390 : isCompact ? 460 : 760;
  const vbHeight = mini ? 205 : isCompact ? 320 : Math.max(220, height);
  const padLeft = mini ? 8 : isCompact ? 8 : 12;
  const padRight = mini ? 98 : isCompact ? 124 : 142;
  const padTop = mini ? 22 : 28;
  const padBottom = mini ? 24 : 30;
  const plotW = vbWidth - padLeft - padRight;
  const plotH = vbHeight - padTop - padBottom;

  const points = useMemo(() => {
    const out: { m: number; ticks: number }[] = [];
    for (let m = startMark; m <= Math.min(mark, endMark); m++) {
      const val = tape[m];
      if (typeof val === "number" && Number.isFinite(val)) {
        out.push({ m, ticks: val });
      }
    }
    return out;
  }, [tape, startMark, mark, endMark]);

  const reachableLines = useMemo(() => {
    const active: { line: Line; isPreview: boolean }[] = [];
    for (const l of lines) {
      if (
        l.priceTicks !== null &&
        (l.status === "reachable" || l.status === "tie-only" || l.status === "needs-profit")
      ) {
        active.push({ line: l, isPreview: false });
      }
    }
    if (
      previewLine &&
      previewLine.priceTicks !== null &&
      !active.some((a) => a.line.rank === previewLine.rank && a.line.priceTicks === previewLine.priceTicks)
    ) {
      active.push({ line: previewLine, isPreview: true });
    }
    return active.slice(0, 2);
  }, [lines, previewLine]);

  const { minTicks, maxTicks, gridTicks } = useMemo(() => {
    const prices = points.map((p) => p.ticks);
    if (prices.length === 0) {
      return { minTicks: 9990, maxTicks: 10010, gridTicks: [9990, 10000, 10010] };
    }
    let minP = Math.min(...prices);
    let maxP = Math.max(...prices);
    if (bankStamp) {
      minP = Math.min(minP, bankStamp.priceTicks);
      maxP = Math.max(maxP, bankStamp.priceTicks);
    }
    const priceRange = Math.max(4, maxP - minP);
    for (const { line } of reachableLines) {
      if (line.priceTicks === null) continue;
      if (
        line.priceTicks >= minP - priceRange * 2.5 &&
        line.priceTicks <= maxP + priceRange * 2.5
      ) {
        minP = Math.min(minP, line.priceTicks);
        maxP = Math.max(maxP, line.priceTicks);
      }
    }
    const span = Math.max(6, maxP - minP);
    const pad = Math.max(1, Math.ceil(span * (bankStamp ? 0.24 : 0.16)));
    const lo = minP - pad;
    const hi = maxP + pad;
    const total = hi - lo;
    const step = Math.max(1, Math.round(total / 4));
    const g: number[] = [];
    const first = Math.ceil(lo / step) * step;
    for (let t = first; t <= hi; t += step) {
      g.push(t);
    }
    return { minTicks: lo, maxTicks: hi, gridTicks: g };
  }, [points, reachableLines, bankStamp]);

  const xForMark = (m: number) => padLeft + ((m - startMark) / spanMarks) * plotW;
  const yForTicks = (t: number) =>
    padTop + (1 - (t - minTicks) / Math.max(1, maxTicks - minTicks)) * plotH;

  const pathD = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${xForMark(p.m).toFixed(1)},${yForTicks(p.ticks).toFixed(1)}`)
      .join(" ");
  }, [points, startMark, spanMarks, minTicks, maxTicks, plotW, plotH]);

  const lastPoint = points[points.length - 1] ?? null;

  const resolvedLines: ResolvedLine[] = useMemo(() => {
    const items: ResolvedLine[] = reachableLines.map(({ line, isPreview }) => {
      const t = line.priceTicks!;
      const raw = yForTicks(t);
      const clamped: "above" | "below" | null =
        raw < padTop ? "above" : raw > padTop + plotH ? "below" : null;
      const clampedY =
        clamped === "above" ? padTop + 4 : clamped === "below" ? padTop + plotH - 4 : raw;
      const formatted = tagLabelForLine(line, t, market, armedTargetRank, clamped);
      return {
        line,
        rawY: clampedY,
        labelY: clampedY,
        clamped,
        tagText: formatted.text,
        isCrown: formatted.isCrown,
        isPreview,
      };
    });

    items.sort((a, b) => a.labelY - b.labelY);
    const minGap = 24;
    for (let i = 1; i < items.length; i++) {
      const prev = items[i - 1]!;
      const cur = items[i]!;
      if (cur.labelY - prev.labelY < minGap) {
        cur.labelY = Math.min(padTop + plotH - 10, prev.labelY + minGap);
        if (cur.labelY - prev.labelY < minGap) {
          prev.labelY = Math.max(padTop + 10, cur.labelY - minGap);
        }
      }
    }
    return items;
  }, [reachableLines, minTicks, maxTicks, plotH, market, armedTargetRank]);

  const xTicks = useMemo(() => {
    const step = spanMarks <= 12 ? 3 : spanMarks <= 35 ? 5 : 15;
    const arr: number[] = [];
    const first = Math.ceil(startMark / step) * step;
    for (let m = first; m <= endMark; m += step) arr.push(m);
    if (!arr.includes(endMark)) arr.push(endMark);
    return arr;
  }, [startMark, endMark, spanMarks]);

  const nonLineStatuses = lines.filter(
    (l) =>
      l.status === "same-side-gap-fixed" ||
      l.status === "already-reached" ||
      l.status === "needs-profit" ||
      l.status === "out-of-range" ||
      (l.status === "tie-only" && l.priceTicks === null),
  );

  const stampPos = useMemo(() => {
    if (!bankStamp || bankStamp.mark < startMark || bankStamp.mark > endMark) return null;
    const x = xForMark(bankStamp.mark);
    const y = yForTicks(bankStamp.priceTicks);
    const text = `BANKED ${formatVirtualPnl(bankStamp.score, market)} · FLAT`;
    const boxW = Math.max(146, Math.min(208, text.length * 6.8 + 18));
    const prevTick = bankStamp.mark > startMark ? tape[bankStamp.mark - 1] : null;
    const cameFromAbove = typeof prevTick === "number" && prevTick > bankStamp.priceTicks;
    const placeLeft = x > padLeft + plotW - (boxW + 12);
    const roomBelow = padTop + plotH - y;
    const roomAbove = y - padTop;
    let boxY: number;
    if (cameFromAbove && roomBelow >= 32) {
      boxY = Math.min(padTop + plotH - 26, y + 12);
    } else if (cameFromAbove && roomAbove >= 48) {
      boxY = Math.max(padTop + 4, y - 48);
    } else if (roomAbove >= 38) {
      boxY = Math.max(padTop + 4, y - 36);
    } else {
      boxY = Math.min(padTop + plotH - 26, y + 12);
    }
    const boxX = placeLeft
      ? Math.max(padLeft + 6, x - boxW - 10)
      : Math.min(padLeft + plotW - boxW - 4, x + 10);
    return { cx: x, cy: y, boxW, boxX, boxY, text };
  }, [bankStamp, startMark, endMark, minTicks, maxTicks, plotW, plotH, market, tape]);

  // Interactive hover crosshair snapped strictly to official integer marks
  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mini || points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * vbWidth;
    if (relX < padLeft || relX > padLeft + plotW) {
      setHoverMark(null);
      return;
    }
    const ratio = (relX - padLeft) / plotW;
    const estMark = Math.round(startMark + ratio * spanMarks);
    const clamped = Math.max(startMark, Math.min(mark, estMark));
    if (typeof tape[clamped] === "number") {
      setHoverMark(clamped);
    } else {
      setHoverMark(null);
    }
  };

  const hoverPoint =
    hoverMark !== null && typeof tape[hoverMark] === "number"
      ? { m: hoverMark, ticks: tape[hoverMark]! }
      : null;

  return (
    <div style={{ width: "100%", position: "relative" }}>
      {!mini && nonLineStatuses.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {nonLineStatuses.map((l, idx) => (
            <span
              key={`${l.kind}-${l.rank}-${l.status}-${idx}`}
              className="pill"
              style={{
                borderColor: l.kind === "crown" ? COLORS.orange : COLORS.pink,
                color: l.kind === "crown" ? COLORS.orangeLine : COLORS.pinkLine,
                background: COLORS.chartBg,
              }}
            >
              {l.label}
            </span>
          ))}
        </div>
      )}

      <svg
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        width="100%"
        height="auto"
        role="img"
        aria-label={
          summary ??
          `SOL/USD price chart at mark ${mark} of ${toMark}. Current price ${lastPoint ? formatPrice(lastPoint.ticks, market) : "syncing"}.`
        }
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverMark(null)}
        style={{
          display: "block",
          width: "100%",
          maxHeight: mini ? 210 : height + 40,
          overflow: "visible",
          userSelect: "none",
          cursor: mini ? "default" : "crosshair",
        }}
      >
        <desc>{summary ?? "Official SOL/USD price trace with conditional rank exit levels."}</desc>

        {/* Chart background (sharp obsidian flat surface) */}
        <rect
          x={padLeft}
          y={padTop}
          width={plotW}
          height={plotH}
          fill={COLORS.chartBg}
          stroke={COLORS.border}
          strokeWidth={1}
          rx={0}
        />

        {/* Subtle architectural corner registration marks */}
        {!mini && (
          <g stroke={COLORS.reticle} strokeWidth={1.2} fill="none">
            <path d={`M${padLeft},${padTop + 8} V${padTop} H${padLeft + 8}`} />
            <path d={`M${padLeft + plotW - 8},${padTop} H${padLeft + plotW} V${padTop + 8}`} />
            <path d={`M${padLeft},${padTop + plotH - 8} V${padTop + plotH} H${padLeft + 8}`} />
            <path d={`M${padLeft + plotW - 8},${padTop + plotH} H${padLeft + plotW} V${padTop + plotH - 8}`} />
          </g>
        )}

        {/* Sparse dark grid lines & price axis */}
        {gridTicks.map((t) => {
          const y = yForTicks(t);
          if (y < padTop + 4 || y > padTop + plotH - 4) return null;
          const overlapsTag = resolvedLines.some((rl) => Math.abs(rl.labelY - y) < 18);
          return (
            <g key={t}>
              <line x1={padLeft} x2={padLeft + plotW} y1={y} y2={y} stroke={COLORS.grid} strokeWidth={1} />
              {!mini && !overlapsTag && (
                <text
                  x={padLeft + plotW + 8}
                  y={y + 4}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11"
                  fontWeight="500"
                  fill={COLORS.textSecondary}
                >
                  {formatPrice(t, market)}
                </text>
              )}
            </g>
          );
        })}

        {/* Final 3-second lock zone */}
        {!mini && endMark >= 90 && startMark < 87 && (
          <g>
            <rect
              x={xForMark(87)}
              y={padTop + 1}
              width={Math.max(0, xForMark(90) - xForMark(87))}
              height={plotH - 2}
              fill={COLORS.finalZone}
            />
            <line
              x1={xForMark(87)}
              x2={xForMark(87)}
              y1={padTop}
              y2={padTop + plotH}
              stroke="#4D433C"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text
              x={xForMark(87) + 3}
              y={padTop + 13}
              fontFamily="IBM Plex Mono, monospace"
              fontSize={isCompact ? "8.5" : "9.5"}
              fontWeight="600"
              fill={COLORS.textSecondary}
            >
              LOCK
            </text>
          </g>
        )}

        {/* Conditional rank target rails */}
        {resolvedLines.map((rl, idx) => {
          const lineStroke = rl.isCrown ? COLORS.orangeLine : COLORS.pinkLine;
          const tagBg = rl.isCrown ? COLORS.orange : COLORS.pink;
          const maxTagW = padRight - 8;
          const tagWidth = mini
            ? Math.min(maxTagW, Math.max(88, rl.tagText.length * 6.3 + 12))
            : Math.min(maxTagW, Math.max(94, rl.tagText.length * 6.6 + 14));
          const tagX = padLeft + plotW + 6;
          return (
            <g key={`${rl.line.kind}-${rl.line.rank}-${rl.line.priceTicks ?? "x"}-${rl.isPreview ? "p" : "l"}-${idx}`}>
              <line
                x1={padLeft}
                x2={padLeft + plotW}
                y1={rl.rawY}
                y2={rl.rawY}
                stroke={lineStroke}
                strokeWidth={rl.isCrown ? 1.8 : 1.5}
                strokeDasharray={rl.isPreview ? "3 3" : rl.isCrown ? "6 4" : "4 3"}
              />
              {Math.abs(rl.labelY - rl.rawY) > 1 && (
                <path
                  d={`M${padLeft + plotW},${rl.rawY} L${padLeft + plotW + 3},${rl.rawY} L${padLeft + plotW + 3},${rl.labelY} L${tagX},${rl.labelY}`}
                  fill="none"
                  stroke={lineStroke}
                  strokeWidth={1}
                />
              )}
              <rect x={tagX} y={rl.labelY - 11} width={tagWidth} height={22} rx={0} fill={tagBg} />
              <text
                x={tagX + 6}
                y={rl.labelY + 3.5}
                fontFamily="IBM Plex Mono, monospace"
                fontSize={mini ? "9.5" : "10"}
                fontWeight="700"
                fill={COLORS.obsidian}
              >
                {rl.tagText}
              </text>
              {rl.isPreview && !mini && (
                <text
                  x={padLeft + 8}
                  y={Math.max(padTop + 12, rl.rawY - 5)}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fontWeight="600"
                  fill={lineStroke}
                >
                  IF UNCHANGED
                </text>
              )}
            </g>
          );
        })}

        {/* Main price trace */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke={COLORS.ivory}
            strokeWidth={mini ? 2.2 : 2.5}
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
        )}

        {/* Interactive crosshair (official mark inspection) */}
        {hoverPoint && !mini && (() => {
          const hx = xForMark(hoverPoint.m);
          const hy = yForTicks(hoverPoint.ticks);
          const deltaVsOpen = anchorTicks !== null ? hoverPoint.ticks - anchorTicks : null;
          const tipText = `M${hoverPoint.m} · ${formatPrice(hoverPoint.ticks, market)}${deltaVsOpen !== null ? ` (${formatVirtualPnl(deltaVsOpen, market)})` : ""}`;
          const tipW = Math.max(122, tipText.length * 6.5 + 14);
          const tipX = hx > padLeft + plotW - tipW - 12 ? hx - tipW - 8 : hx + 8;
          const tipY = Math.max(padTop + 6, Math.min(padTop + plotH - 26, hy - 28));
          return (
            <g style={{ pointerEvents: "none" }}>
              <line x1={hx} x2={hx} y1={padTop} y2={padTop + plotH} stroke="#6E635A" strokeDasharray="2 3" strokeWidth={1} />
              <line x1={padLeft} x2={padLeft + plotW} y1={hy} y2={hy} stroke="#6E635A" strokeDasharray="2 3" strokeWidth={1} />
              <rect x={hx - 4} y={hy - 4} width={8} height={8} fill={COLORS.pink} stroke={COLORS.obsidian} strokeWidth={1.2} />
              <rect x={tipX} y={tipY} width={tipW} height={22} fill={COLORS.ivory} />
              <text
                x={tipX + 7}
                y={tipY + 14.5}
                fontFamily="IBM Plex Mono, monospace"
                fontSize="10"
                fontWeight="700"
                fill={COLORS.obsidian}
              >
                {tipText}
              </text>
            </g>
          );
        })()}

        {/* Current official point marker */}
        {lastPoint && (
          <g>
            <rect
              x={xForMark(lastPoint.m) - (mini ? 4.5 : 5.5)}
              y={yForTicks(lastPoint.ticks) - (mini ? 4.5 : 5.5)}
              width={mini ? 9 : 11}
              height={mini ? 9 : 11}
              fill={COLORS.obsidian}
              stroke={COLORS.ivory}
              strokeWidth={2}
            />
            <rect
              x={xForMark(lastPoint.m) - 2}
              y={yForTicks(lastPoint.ticks) - 2}
              width={4}
              height={4}
              fill={COLORS.orange}
            />
          </g>
        )}

        {/* Sharp Banked stamp */}
        {stampPos && (
          <g className="bank-stamp">
            <rect
              x={stampPos.cx - 6.5}
              y={stampPos.cy - 6.5}
              width={13}
              height={13}
              fill={COLORS.orange}
              stroke={COLORS.ivory}
              strokeWidth={1.8}
            />
            <rect
              x={stampPos.boxX}
              y={stampPos.boxY}
              width={stampPos.boxW}
              height={24}
              rx={0}
              fill={COLORS.orange}
              stroke={COLORS.ivory}
              strokeWidth={1}
            />
            <text
              x={stampPos.boxX + stampPos.boxW / 2}
              y={stampPos.boxY + 15.5}
              textAnchor="middle"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="10"
              fontWeight="700"
              fill={COLORS.obsidian}
            >
              {stampPos.text}
            </text>
          </g>
        )}

        {/* X-axis mark labels */}
        {xTicks.map((m) => {
          const x = xForMark(m);
          const secLeft = Math.max(0, 90 - m);
          return (
            <text
              key={m}
              x={x}
              y={padTop + plotH + 17}
              textAnchor={m === startMark ? "start" : m === endMark ? "end" : "middle"}
              fontFamily="IBM Plex Mono, monospace"
              fontSize="10.5"
              fontWeight="500"
              fill={COLORS.textSecondary}
            >
              {m === 90 ? "Bell" : `-${secLeft}s`}
            </text>
          );
        })}

        {!mini && (
          <text
            x={padLeft}
            y={padTop - 10}
            fontFamily="IBM Plex Mono, monospace"
            fontSize="10"
            fontWeight="600"
            fill={COLORS.textSecondary}
          >
            {resolvedLines.length > 0
              ? `${market.symbol} · CONDITIONAL RAILS · HOVER TO INSPECT MARKS`
              : `${market.symbol} · OFFICIAL MARKS · HOVER TO INSPECT`}
          </text>
        )}
      </svg>
    </div>
  );
}
