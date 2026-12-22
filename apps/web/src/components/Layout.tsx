import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Clock, Compass, Gift, Play, User } from "lucide-react";
import { Wordmark } from "./Brand";

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: "/", label: "Play", icon: Play, match: (p: string) => p === "/" || p === "/play" || p === "/learn" || p === "/practice" || p.startsWith("/replay") },
  { to: "/rooms", label: "Rooms", icon: Compass, match: (p: string) => p.startsWith("/rooms") || p.startsWith("/create") || p.startsWith("/join") || p.startsWith("/room") },
  { to: "/history", label: "History", icon: Clock, match: (p: string) => p.startsWith("/history") },
  { to: "/rewards", label: "Rewards", icon: Gift, match: (p: string) => p.startsWith("/rewards") || p.startsWith("/result") },
  { to: "/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/profile") },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((i) => i.to !== "/history");

export function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation();
  const isArenaRoute =
    pathname.startsWith("/match/") ||
    pathname.startsWith("/watch/") ||
    pathname.startsWith("/practice") ||
    pathname.endsWith("/open");

  return (
    <div className="app-shell">
      {!isArenaRoute && (
        <>
          {/* Architectural broadcast masthead strip */}
          <div className="masthead-strip" aria-hidden="true">
            <div className="masthead-inner">
              <span>
                <strong style={{ color: "var(--color-orange)" }}>■</strong> SOL/USD · 90s MATCH · MAGICBLOCK PER
              </span>
              <span className="masthead-right">
                SOLANA DEVNET · TEST USDC ONLY · NO CASH VALUE · FREE ENTRY
              </span>
            </div>
          </div>

          <header className="top-nav">
            <div className="top-nav-inner">
              <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
                <Link to="/" aria-label="king home">
                  <Wordmark />
                </Link>
                <nav className="nav-links" aria-label="Main navigation">
                  {NAV_ITEMS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={() => `nav-link${item.match(pathname) ? " active" : ""}`}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              </div>
              <div className="nav-right">
                <span
                  className="pill pill-muted"
                  title="All on-chain prizes use Solana Devnet test USDC with no cash value."
                >
                  Devnet
                </span>
                <WalletMultiButton />
              </div>
            </div>
          </header>
        </>
      )}

      <main className={`main-content${isArenaRoute ? " arena-main" : ""}`}>{children}</main>

      {!isArenaRoute && (
        <nav className="bottom-nav" aria-label="Mobile navigation">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`bottom-nav-item${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.7} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
