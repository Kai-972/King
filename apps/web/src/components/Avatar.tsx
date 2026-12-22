import React from "react";

interface AvatarProps {
  id: number;
  alias: string;
  size?: number;
  isBot?: boolean;
}

const OBSIDIAN = "#0B0908";
const IVORY = "#F5EFE6";
const PINK = "#FF8FC6";
const ORANGE = "#FF6D24";

/** 12 sharp brutalist square preset avatars (0px radius).
 *  High-contrast obsidian, ivory, pink, and orange sliced geometry + bold Roman serif initial. */
export function Avatar({ id, alias, size = 32, isBot = false }: AvatarProps) {
  const idx = ((id % 12) + 12) % 12;
  const initial = (alias.trim()[0] ?? "K").toUpperCase();

  const patterns: { bg: string; fg: string; border: string; shape: React.ReactNode }[] = [
    {
      bg: IVORY,
      fg: OBSIDIAN,
      border: IVORY,
      shape: <polygon points="20,0 32,0 32,14" fill={ORANGE} />,
    },
    {
      bg: PINK,
      fg: OBSIDIAN,
      border: PINK,
      shape: <polygon points="0,24 32,16 32,32 0,32" fill={OBSIDIAN} />,
    },
    {
      bg: ORANGE,
      fg: OBSIDIAN,
      border: ORANGE,
      shape: <rect x="0" y="0" width="9" height="9" fill={IVORY} />,
    },
    {
      bg: "#1B1715",
      fg: IVORY,
      border: "#6E635A",
      shape: (
        <>
          <rect x="0" y="0" width="32" height="4" fill={ORANGE} />
          <rect x="24" y="24" width="8" height="8" fill={PINK} />
        </>
      ),
    },
    {
      bg: "#1B1715",
      fg: IVORY,
      border: PINK,
      shape: <polygon points="0,0 14,0 0,14" fill={PINK} />,
    },
    {
      bg: PINK,
      fg: OBSIDIAN,
      border: PINK,
      shape: <rect x="25" y="0" width="7" height="32" fill={ORANGE} />,
    },
    {
      bg: ORANGE,
      fg: OBSIDIAN,
      border: ORANGE,
      shape: <polygon points="32,20 32,32 16,32" fill={OBSIDIAN} />,
    },
    {
      bg: IVORY,
      fg: OBSIDIAN,
      border: IVORY,
      shape: <rect x="0" y="26" width="32" height="6" fill={PINK} />,
    },
    {
      bg: "#1B1715",
      fg: IVORY,
      border: ORANGE,
      shape: <polygon points="0,32 32,32 32,20" fill={ORANGE} />,
    },
    {
      bg: ORANGE,
      fg: OBSIDIAN,
      border: ORANGE,
      shape: <rect x="0" y="0" width="32" height="5" fill={OBSIDIAN} />,
    },
    {
      bg: PINK,
      fg: OBSIDIAN,
      border: PINK,
      shape: <polygon points="0,0 10,0 0,10" fill={OBSIDIAN} />,
    },
    {
      bg: IVORY,
      fg: OBSIDIAN,
      border: IVORY,
      shape: <polygon points="22,0 32,0 32,32" fill={OBSIDIAN} />,
    },
  ];

  const pat = patterns[idx] ?? patterns[0]!;

  return (
    <span
      title={isBot ? `${alias} (bot)` : alias}
      aria-hidden="true"
      style={{
        display: "inline-flex",
        position: "relative",
        width: size,
        height: size,
        borderRadius: 0,
        overflow: "hidden",
        border: `1px solid ${pat.border}`,
        background: pat.bg,
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        style={{ position: "absolute", inset: 0 }}
      >
        {pat.shape}
      </svg>
      <span
        style={{
          position: "relative",
          zIndex: 1,
          fontFamily: "var(--font-display)",
          fontWeight: 900,
          fontSize: Math.max(12, Math.round(size * 0.5)),
          lineHeight: 1,
          color: pat.fg,
        }}
      >
        {isBot ? "B" : initial}
      </span>
    </span>
  );
}
