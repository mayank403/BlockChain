import React from "react";
import { Clock, CheckCircle2, XCircle, Sparkles } from "lucide-react";
import { formatEth, formatTimeLeft, shortenAddress } from "../utils/blockchain";

export function getCampaignStatus(campaign, nowSec) {
  if (campaign.cancelled) {
    return { label: "Cancelled", className: "badge-cancelled", icon: XCircle };
  }
  const goalMet = campaign.amountRaised >= campaign.goal;
  if (goalMet) {
    return { label: "Goal Reached", className: "badge-funded", icon: CheckCircle2 };
  }
  if (Number(nowSec) >= Number(campaign.deadline)) {
    return { label: "Expired (Refundable)", className: "badge-expired", icon: Clock };
  }
  return { label: "Active", className: "badge-active", icon: Sparkles };
}

export default function CampaignCard({ campaign, nowSec, currentAddress, onSelect }) {
  const status = getCampaignStatus(campaign, nowSec);
  const StatusIcon = status.icon;

  const progress =
    campaign.goal > 0n
      ? Math.min(100, Number((campaign.amountRaised * 100n) / campaign.goal))
      : 0;

  const isCreator =
    currentAddress &&
    campaign.creator.toLowerCase() === currentAddress.toLowerCase();

  return (
    <div className="card" onClick={() => onSelect(campaign)} style={{ cursor: "pointer" }}>
      <div className="card-header">
        <span className="badge badge-category">{campaign.category || "General"}</span>
        <span className={`badge ${status.className}`}>
          <StatusIcon size={12} />
          {status.label}
        </span>
      </div>

      <div>
        <h3 className="card-title">{campaign.title}</h3>
        <p className="card-desc">{campaign.description}</p>
      </div>

      <div>
        <div className="card-meta" style={{ marginBottom: 6 }}>
          <span>
            <strong>{formatEth(campaign.amountRaised)} ETH</strong> raised
          </span>
          <span>
            Goal: <strong>{formatEth(campaign.goal)} ETH</strong> ({progress}%)
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="card-meta" style={{ paddingTop: 4, borderTop: "1px solid var(--border)" }}>
        <span>
          By {shortenAddress(campaign.creator)} {isCreator ? "(You)" : ""}
        </span>
        <span>
          {Number(campaign.milestoneCount)} milestones ·{" "}
          {formatTimeLeft(campaign.deadline, nowSec)}
        </span>
      </div>
    </div>
  );
}
