import React, { useEffect, useState } from "react";
import { CheckCircle2, Coins, RotateCcw, ShieldCheck, X, XCircle } from "lucide-react";
import { formatEth, formatTimeLeft, shortenAddress } from "../utils/blockchain";
import { getCampaignStatus } from "./CampaignCard";

export default function CampaignDetailModal({
  campaign,
  nowSec,
  currentAddress,
  readContract,
  onClose,
  onContribute,
  onReleaseMilestone,
  onCancelCampaign,
  onClaimRefund,
  busy,
}) {
  const [milestones, setMilestones] = useState([]);
  const [contributors, setContributors] = useState([]);
  const [myContribution, setMyContribution] = useState(0n);
  const [amountEth, setAmountEth] = useState("0.5");

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      if (!readContract || !campaign) return;
      const [ms, contribs, myAmt] = await Promise.all([
        readContract.getMilestones(campaign.id),
        readContract.getContributors(campaign.id),
        currentAddress ? readContract.contributions(campaign.id, currentAddress) : 0n,
      ]);
      if (!active) return;
      setMilestones(ms);
      setContributors(contribs);
      setMyContribution(myAmt);
    }
    loadDetails();
    return () => {
      active = false;
    };
  }, [readContract, campaign, currentAddress]);

  const status = getCampaignStatus(campaign, nowSec);
  const isCreator =
    currentAddress &&
    campaign.creator.toLowerCase() === currentAddress.toLowerCase();
  const goalMet = campaign.amountRaised >= campaign.goal;
  const expired = Number(nowSec) >= Number(campaign.deadline);
  const canContribute = !campaign.cancelled && !expired;
  const canRefund =
    myContribution > 0n && (campaign.cancelled || (expired && !goalMet));
  const canCancel =
    isCreator &&
    !campaign.cancelled &&
    !goalMet &&
    campaign.amountWithdrawn === 0n;

  const progress =
    campaign.goal > 0n
      ? Math.min(100, Number((campaign.amountRaised * 100n) / campaign.goal))
      : 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="badge badge-category">{campaign.category}</span>
            <span className={`badge ${status.className}`}>{status.label}</span>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div>
          <h2 style={{ marginBottom: 6 }}>{campaign.title}</h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.92rem" }}>
            {campaign.description}
          </p>
        </div>

        <div style={{ background: "var(--bg-elevated)", padding: 14, borderRadius: 12, border: "1px solid var(--border)" }}>
          <div className="card-meta" style={{ marginBottom: 8 }}>
            <span>
              Escrow Balance: <strong>{formatEth(campaign.amountRaised - campaign.amountWithdrawn)} ETH</strong>
            </span>
            <span>
              Raised: <strong>{formatEth(campaign.amountRaised)} / {formatEth(campaign.goal)} ETH</strong> ({progress}%)
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="card-meta" style={{ marginTop: 8 }}>
            <span>Creator: <span className="mono">{shortenAddress(campaign.creator)}</span> {isCreator ? "(You)" : ""}</span>
            <span>{formatTimeLeft(campaign.deadline, nowSec)} · {contributors.length} backers</span>
          </div>
        </div>

        {canContribute && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "var(--accent-soft)", padding: 14, borderRadius: 12, border: "1px solid #cce7e2" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--accent-hover)" }}>
                Back This Project
              </span>
              <div className="quick-amounts">
                {["0.25", "0.5", "1", "2"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`chip-btn ${amountEth === preset ? "selected" : ""}`}
                    onClick={() => setAmountEth(preset)}
                  >
                    {preset} ETH
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="number"
                step="0.05"
                min="0.01"
                value={amountEth}
                onChange={(e) => setAmountEth(e.target.value)}
                placeholder="ETH amount"
                style={{ maxWidth: 150 }}
              />
              <button
                className="btn btn-primary"
                disabled={busy || Number(amountEth) <= 0}
                onClick={() => onContribute(campaign.id, amountEth)}
              >
                <Coins size={16} />
                {busy ? "Sending..." : `Contribute ${amountEth || 0} ETH`}
              </button>
              {myContribution > 0n && (
                <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  Your stake: <strong>{formatEth(myContribution)} ETH</strong>
                </span>
              )}
            </div>
          </div>
        )}

        <div>
          <h4 style={{ marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={16} color="#0d9488" />
            Escrow Milestones
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {milestones.map((m, idx) => (
              <div key={idx} className="milestone-item">
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    #{idx + 1} · {m.title}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    Allocation: {Number(m.percentage)}% of raised pool
                  </div>
                </div>
                {m.released ? (
                  <span className="badge badge-funded">
                    <CheckCircle2 size={12} /> Released
                  </span>
                ) : isCreator && goalMet && !campaign.cancelled ? (
                  <button
                    className="btn btn-success"
                    style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                    disabled={busy}
                    onClick={() => onReleaseMilestone(campaign.id, idx)}
                  >
                    Release Payout
                  </button>
                ) : (
                  <span className="badge badge-category">Locked in Escrow</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {(canRefund || canCancel) && (
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", borderTop: "1px solid var(--border)", paddingTop: 14 }}>
            {canCancel && (
              <button
                className="btn btn-danger"
                disabled={busy}
                onClick={() => onCancelCampaign(campaign.id)}
              >
                <XCircle size={16} />
                Cancel Campaign
              </button>
            )}
            {canRefund && (
              <button
                className="btn btn-success"
                disabled={busy}
                onClick={() => onClaimRefund(campaign.id)}
              >
                <RotateCcw size={16} />
                Claim {formatEth(myContribution)} ETH Refund
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
