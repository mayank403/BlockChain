import React from "react";
import { Activity, ArrowUpRight, CheckCircle2, Coins, RotateCcw, XCircle } from "lucide-react";
import { formatEth, shortenAddress } from "../utils/blockchain";

export default function ActivityFeed({ events }) {
  if (!events.length) {
    return (
      <div className="empty-state">
        <p>No on-chain events recorded yet. Fund or create a campaign to see live transactions.</p>
      </div>
    );
  }

  function renderEventDetails(ev) {
    switch (ev.name) {
      case "CampaignCreated":
        return {
          icon: <Activity size={16} color="#818cf8" />,
          title: `Campaign #${ev.args.campaignId} Created: "${ev.args.title}"`,
          subtitle: `Creator ${shortenAddress(ev.args.creator)} · Goal ${formatEth(ev.args.goal)} ETH`,
        };
      case "ContributionReceived":
        return {
          icon: <Coins size={16} color="#34d399" />,
          title: `Contribution to Campaign #${ev.args.campaignId}`,
          subtitle: `${shortenAddress(ev.args.contributor)} sent ${formatEth(ev.args.amount)} ETH`,
        };
      case "MilestoneReleased":
        return {
          icon: <CheckCircle2 size={16} color="#10b981" />,
          title: `Milestone Released on Campaign #${ev.args.campaignId}`,
          subtitle: `"${ev.args.title}" · ${formatEth(ev.args.amount)} ETH withdrawn`,
        };
      case "CampaignCancelled":
        return {
          icon: <XCircle size={16} color="#fda4af" />,
          title: `Campaign #${ev.args.campaignId} Cancelled`,
          subtitle: "Refunds unlocked for all backers",
        };
      case "RefundClaimed":
        return {
          icon: <RotateCcw size={16} color="#fcd34d" />,
          title: `Refund Claimed on Campaign #${ev.args.campaignId}`,
          subtitle: `${shortenAddress(ev.args.contributor)} recovered ${formatEth(ev.args.amount)} ETH`,
        };
      default:
        return {
          icon: <ArrowUpRight size={16} />,
          title: ev.name,
          subtitle: "",
        };
    }
  }

  return (
    <div className="activity-list">
      {events.map((ev) => {
        const info = renderEventDetails(ev);
        return (
          <div key={`${ev.txHash}-${ev.logIndex}`} className="activity-item">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {info.icon}
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>{info.title}</div>
                <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                  {info.subtitle}
                </div>
              </div>
            </div>
            <div className="mono" style={{ color: "var(--text-muted)", textAlign: "right" }}>
              <div>Block #{ev.blockNumber}</div>
              <div>Tx {shortenAddress(ev.txHash)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
