import React from "react";

/** Razor-sharp brutalist king sign: flat orange finish bar, crisp ivory stepped trace, pink square node. */
export function KingSign({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="3" fill="#FF6D24" />
      <path
        d="M2 19L7.5 14L11 16.5L16 9.5L18.5 11.5L22 7"
        stroke="#F5EFE6"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="19" y="5" width="4" height="4" fill="#FF8FC6" />
    </svg>
  );
}

/** Lowercase wordmark `king` set in bold Roman serif (Playfair Display). */
export function Wordmark({ withSign = true }: { withSign?: boolean }) {
  return (
    <span className="wordmark">
      {withSign && <KingSign size={22} />}
      <span>king</span>
    </span>
  );
}

/** Razor-sharp 2D geometric crown slab tied strictly to the verified leading rank. */
export function CrownMark({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 14"
      fill="none"
      aria-hidden="true"
      style={{ display: "inline-block", verticalAlign: "-1px", flexShrink: 0 }}
    >
      <path
        d="M1 12L2 2.5L6 7.5L8 1.5L10 7.5L14 2.5L15 12H1Z"
        fill="#FF6D24"
        stroke="#0B0908"
        strokeWidth="0.9"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/** Sharp architectural diagonal motif — zero soft blobs, pure obsidian/orange/pink geometry. */
export function BrandMotif({ size = 76 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <rect x="0" y="0" width="80" height="80" fill="#13100F" stroke="#2C2622" strokeWidth="1" />
      <polygon points="0,80 42,0 80,0 38,80" fill="#FF6D24" />
      <polygon points="38,80 80,0 80,44 61,80" fill="#FF8FC6" />
      <rect x="8" y="8" width="18" height="4" fill="#F5EFE6" />
      <rect x="54" y="68" width="18" height="4" fill="#0B0908" />
    </svg>
  );
}

/** Sharp diagonal cut graphic stamp for Result poster headers. */
export function DiagonalStamp({ variant }: { variant: "win" | "loss" | "tie" | "practice" }) {
  const accent =
    variant === "win" ? "#FF6D24" : variant === "loss" ? "#FF8FC6" : variant === "tie" ? "#FF6D24" : "#2C2622";
  const bar = variant === "win" ? "#FF8FC6" : variant === "loss" ? "#F5EFE6" : "#F5EFE6";
  return (
    <svg
      width="92"
      height="20"
      viewBox="0 0 92 20"
      fill="none"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <polygon points="0,20 12,0 92,0 80,20" fill={accent} />
      <polygon points="0,20 12,0 26,0 14,20" fill={bar} />
    </svg>
  );
}
