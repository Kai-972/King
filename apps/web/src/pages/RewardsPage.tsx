import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Copy, ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  claimUiReceipt,
  explorerTx,
  getUiReceipt,
  isLiveRoundId,
  king,
  listUiReceipts,
  type Receipt,
  type RoundView,
  type UiReceipt,
} from "../data/king";
import { useLiveKing } from "../data/LiveKingContext";
import { formatTokenAmount, shortAddress } from "../lib/format";

export function RewardsPage() {
  const { id } = useParams();
  if (id && isLiveRoundId(id)) {
    return <LiveRewardsView roundId={id} />;
  }
  return <MockRewardsView id={id} />;
}

/** Live devnet claim receipt screen driven by real createKingClient. */
function LiveRewardsView({ roundId }: { roundId: string }) {
  const liveKing = useLiveKing();
  const [round, setRound] = useState<RoundView | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimSig, setClaimSig] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [r, rc] = await Promise.all([
          liveKing.getRound(roundId),
          liveKing.getReceipt(roundId),
        ]);
        if (!active) return;
        setRound(r);
        setReceipt(rc);
        setErrorMsg(null);
      } catch (e: unknown) {
        if (active) setErrorMsg(e instanceof Error ? e.message : String(e));
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [liveKing, roundId]);

  const handleClaim = async () => {
    setClaiming(true);
    setErrorMsg(null);
    try {
      const { signature } = await liveKing.claim(roundId);
      setClaimSig(signature);
      const rc = await liveKing.getReceipt(roundId).catch(() => null);
      if (rc) setReceipt(rc);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setClaiming(false);
    }
  };

  if (!round && !errorMsg) {
    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <p className="font-mono muted-text">Loading live receipt for round #{roundId}…</p>
      </div>
    );
  }

  const amount = receipt?.amount ?? 0n;
  const status = claimSig ? "claimed" : (receipt?.status ?? "none");
  const isVoided = round?.phase === "voided" || status === "void";

  return (
    <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Link to={`/result/${roundId}`} className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
          <ArrowLeft size={16} /> Result
        </Link>
        <span className="pill pill-crown">Live · devnet · #{roundId}</span>
      </div>

      <div>
        <h1 className="page-title">Round #{roundId} receipt</h1>
        <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
          Devnet test USDC claim goes only to the originally seated wallet. No cash value.
        </p>
      </div>

      {isVoided && (
        <div className="notice-banner danger" role="alert">
          <span><strong>Round voided:</strong> {round?.voidReason ?? "unspecified"}</span>
        </div>
      )}

      {errorMsg && (
        <div className="notice-banner danger" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="surface-panel" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
          <div>
            <div className="section-label">Entitlement amount</div>
            <div className="font-display tnum" style={{ fontSize: 40, fontWeight: 900, lineHeight: 1, marginTop: 6 }}>
              {formatTokenAmount(amount, 6, 2, 6)} <span style={{ fontSize: 18, fontWeight: 700 }}>test USDC</span>
            </div>
            <div className="muted-text font-mono" style={{ fontSize: 11, marginTop: 4 }}>
              test USDC · no cash value · base units {amount.toString()}
            </div>
          </div>
          <span className={`pill${status === "claimed" ? " pill-positive" : status === "claimable" ? " pill-crown" : " pill-muted"}`}>
            {status}
          </span>
        </div>

        <div style={{ borderTop: "1px solid var(--color-border-subtle)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
          <Row label="Network" value="Solana Devnet" />
          <Row label="Round ID" value={`#${roundId}`} mono />
          <Row label="Wallet" value={shortAddress(receipt?.wallet ?? liveKing.wallet)} mono />
          {claimSig && <Row label="Claim signature" value={shortAddress(claimSig)} mono />}
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {status === "claimable" && !claimSig && (
            <button type="button" className="btn btn-crown" disabled={claiming} onClick={() => void handleClaim()}>
              {claiming ? "Confirm in wallet…" : `Claim ${formatTokenAmount(amount, 6, 2, 6)} test USDC`}
            </button>
          )}
          {claimSig && (
            <a href={explorerTx(claimSig)} target="_blank" rel="noreferrer" className="btn btn-secondary">
              View on Explorer <ExternalLink size={14} />
            </a>
          )}
          <Link to="/rooms" className="btn btn-ghost">Back to rooms</Link>
        </div>
      </div>
    </div>
  );
}

function MockRewardsView({ id }: { id: string | undefined }) {
  const [receipts, setReceipts] = useState<UiReceipt[]>([]);
  const [tab, setTab] = useState<"all" | "claimable" | "finalized">("all");
  const [active, setActive] = useState<UiReceipt | null>(null);
  const [claimStep, setClaimStep] = useState<"idle" | "submitted" | "confirmed" | "finalized" | "declined" | "already-claimed">("idle");
  const [wrongWalletDemo, setWrongWalletDemo] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);
  const [copiedRound, setCopiedRound] = useState(false);
  const { publicKey } = useWallet();

  useEffect(() => {
    let mounted = true;
    void listUiReceipts().then((list) => {
      if (mounted) setReceipts(list);
    });
    if (id) {
      void getUiReceipt(id).then((r) => {
        if (!mounted) return;
        setActive(r);
        setClaimStep(r.status === "finalized" || r.status === "claimed" ? "finalized" : "idle");
      });
    } else {
      setActive(null);
    }
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleClaim = async () => {
    if (!active) return;
    setClaimStep("submitted");
    try {
      const res = await claimUiReceipt(active.roundId);
      setActive({
        ...active,
        status: "confirmed",
        signature: res.signature,
        explorerUrl: `https://explorer.solana.com/tx/${res.signature}?cluster=devnet`,
      });
      window.setTimeout(() => {
        setClaimStep("confirmed");
        window.setTimeout(() => {
          setClaimStep("finalized");
          setActive((prev) => (prev ? { ...prev, status: "finalized" } : prev));
        }, 600);
      }, 450);
    } catch {
      setClaimStep("declined");
    }
  };

  const copyText = async (text: string, which: "sig" | "round") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "sig") {
        setCopiedSig(true);
        window.setTimeout(() => setCopiedSig(false), 1500);
      } else {
        setCopiedRound(true);
        window.setTimeout(() => setCopiedRound(false), 1500);
      }
    } catch {
      // ignore
    }
  };

  if (id && active) {
    const connectedAddr = publicKey?.toBase58() ?? null;
    const isWrongWallet =
      wrongWalletDemo || (!king.isMock && connectedAddr !== null && connectedAddr !== active.wallet);

    return (
      <div className="page-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <Link to="/rewards" className="btn btn-ghost btn-sm" style={{ marginLeft: -12 }}>
            <ArrowLeft size={16} /> Rewards
          </Link>
          <span className="pill pill-muted">Devnet · test USDC</span>
        </div>

        <div>
          <span className="pill pill-ink" style={{ marginBottom: 10 }}>
            Replay receipt · no real tokens moved
          </span>
          <h1 className="page-title">{active.roundName}</h1>
          <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 14 }}>
            Claim transfers are strictly separate from in-match banking.
          </p>
        </div>

        <div className="surface-panel" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
            <div>
              <div className="section-label">Entitlement amount</div>
              <div className="font-display tnum" style={{ fontSize: 42, fontWeight: 900, lineHeight: 1, marginTop: 6 }}>
                {formatTokenAmount(active.amount, active.mint.decimals)}{" "}
                <span style={{ fontSize: 18, fontWeight: 700 }}>test USDC</span>
              </div>
              <div className="muted-text font-mono" style={{ fontSize: 11, marginTop: 4 }}>
                Solana Devnet test token · no cash value
              </div>
            </div>
            <span
              className={`pill${
                claimStep === "finalized" || claimStep === "already-claimed"
                  ? " pill-positive"
                  : claimStep === "submitted" || claimStep === "confirmed"
                    ? " pill-crown"
                    : " pill-ink"
              }`}
            >
              {claimStep === "already-claimed"
                ? "Already claimed"
                : claimStep === "finalized"
                  ? "Finalized"
                  : claimStep === "confirmed"
                    ? "Confirmed"
                    : claimStep === "submitted"
                      ? "Submitted"
                      : claimStep === "declined"
                        ? "Declined"
                        : "Claimable"}
            </span>
          </div>

          <div style={{ borderTop: "1px solid var(--color-border-subtle)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
            <Row label="Finish award" value={`${formatTokenAmount(active.finishAward, active.mint.decimals)} test USDC`} mono />
            <Row label="Time reward" value={`${formatTokenAmount(active.timeReward, active.mint.decimals)} test USDC`} mono />
            <Row label="Network" value="Solana Devnet" />
            <Row label="Originally seated wallet" value={shortAddress(active.wallet)} mono />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span className="muted-text">Round ID</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span className="font-mono" style={{ fontSize: 12 }}>{active.roundId}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: 32, padding: "0 8px" }}
                  onClick={() => void copyText(active.roundId, "round")}
                >
                  <Copy size={13} /> {copiedRound ? "Copied" : "Copy"}
                </button>
              </span>
            </div>
            <Row label="Fee payer" value="Seated wallet (demo P0)" />
            {active.signature && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span className="muted-text">Transaction ref</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span className="font-mono" style={{ fontSize: 12 }}>{shortAddress(active.signature)}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ minHeight: 32, padding: "0 8px" }}
                    onClick={() => void copyText(active.signature!, "sig")}
                  >
                    <Copy size={13} /> {copiedSig ? "Copied" : "Copy"}
                  </button>
                </span>
              </div>
            )}
          </div>

          {isWrongWallet && (
            <div className="notice-banner danger">
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <ShieldAlert size={18} />
                <span>
                  <strong>Wrong wallet connected.</strong> Claims go only to the originally seated wallet ({shortAddress(active.wallet)}).
                </span>
              </div>
            </div>
          )}

          {claimStep === "submitted" && (
            <div className="notice-banner warn">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Loader2 size={16} className="spin" /> Submitted · checking Devnet confirmation (no second claim button).
              </span>
            </div>
          )}

          {claimStep === "confirmed" && (
            <div className="notice-banner warn">
              <span>Confirmed · waiting for finality. You can leave safely.</span>
            </div>
          )}

          {(claimStep === "finalized" || claimStep === "already-claimed") && (
            <div className="notice-banner positive">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <CheckCircle2 size={16} />{" "}
                {claimStep === "already-claimed"
                  ? "Already claimed to the originally seated wallet."
                  : `Received (mock simulation) · ${formatTokenAmount(active.amount, active.mint.decimals)} test USDC · no cash value`}
              </span>
            </div>
          )}

          {claimStep === "declined" && (
            <div className="notice-banner danger">
              <span>Claim declined or failed. Your entitlement remains available to retry.</span>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 4 }}>
            {(claimStep === "idle" || claimStep === "declined") && (
              <button type="button" className="btn btn-crown" disabled={isWrongWallet} onClick={() => void handleClaim()}>
                Claim {formatTokenAmount(active.amount, active.mint.decimals)} test USDC
              </button>
            )}
            {active.explorerUrl && claimStep === "finalized" && (
              <a href={active.explorerUrl} target="_blank" rel="noreferrer" className="btn btn-secondary">
                View on Explorer <ExternalLink size={14} />
              </a>
            )}
            <Link to={`/result/${active.roundId}`} className="btn btn-ghost">
              Return to result
            </Link>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span className="muted-text font-mono" style={{ fontSize: 11 }}>EDGE STATES:</span>
          <button type="button" className={`variant-chip${wrongWalletDemo ? " active" : ""}`} onClick={() => setWrongWalletDemo((v) => !v)}>
            Wrong wallet
          </button>
          <button type="button" className={`variant-chip${claimStep === "declined" ? " active" : ""}`} onClick={() => setClaimStep(claimStep === "declined" ? "idle" : "declined")}>
            Declined
          </button>
          <button type="button" className={`variant-chip${claimStep === "already-claimed" ? " active" : ""}`} onClick={() => setClaimStep(claimStep === "already-claimed" ? "idle" : "already-claimed")}>
            Already claimed
          </button>
        </div>
      </div>
    );
  }

  const filtered = receipts.filter((r) => {
    if (tab === "all") return true;
    if (tab === "claimable") return r.status === "claimable";
    return r.status === "finalized" || r.status === "claimed";
  });

  return (
    <div className="page-stack" style={{ maxWidth: 880, margin: "0 auto" }}>
      <div>
        <span className="pill pill-muted" style={{ marginBottom: 8 }}>
          Solana Devnet · test USDC · no cash value
        </span>
        <h1 className="page-title">Rewards</h1>
        <p className="muted-text" style={{ margin: "6px 0 0", fontSize: 15 }}>
          Individual round entitlements only — no pooled withdraw button and no custodial balance.
        </p>
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        {(["all", "claimable", "finalized"] as const).map((t) => (
          <button key={t} type="button" className={`variant-chip${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      <div style={{ borderTop: "1px solid var(--color-border-control)" }}>
        {filtered.length === 0 ? (
          <div style={{ padding: "24px 0" }} className="muted-text font-mono">
            No {tab} receipts.
          </div>
        ) : (
          filtered.map((r) => (
            <div
              key={r.roundId}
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
                  <span className="font-display" style={{ fontWeight: 700, fontSize: 19 }}>{r.roundName}</span>
                  <span className={`pill${r.status === "finalized" ? " pill-positive" : " pill-crown"}`}>{r.status}</span>
                </div>
                <div className="muted-text font-mono" style={{ fontSize: 11.5 }}>
                  Finish {formatTokenAmount(r.finishAward, r.mint.decimals)} + Time{" "}
                  {formatTokenAmount(r.timeReward, r.mint.decimals)} · Wallet {shortAddress(r.wallet)}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ textAlign: "right" }}>
                  <div className="font-mono" style={{ fontWeight: 700, fontSize: 16 }}>
                    {formatTokenAmount(r.amount, r.mint.decimals)} test USDC
                  </div>
                  <div className="muted-text font-mono" style={{ fontSize: 10 }}>no cash value</div>
                </div>
                <Link to={`/rewards/${r.roundId}`} className="btn btn-secondary btn-sm">
                  Open receipt
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
      <span className="muted-text">{label}</span>
      <span className={mono ? "font-mono" : undefined} style={{ fontWeight: 600 }}>
        {value}
      </span>
    </div>
  );
}
