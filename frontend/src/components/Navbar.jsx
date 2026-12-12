import React from "react";
import { Blocks, Plus, Wallet } from "lucide-react";
import { formatEth, shortenAddress } from "../utils/blockchain";

export default function Navbar({
  connected,
  mode,
  blockNumber,
  accounts,
  selectedAccountIndex,
  onSelectAccount,
  onOpenCreate,
}) {
  const networkLabel =
    mode === "hardhat"
      ? `Hardhat Local · Block #${blockNumber}`
      : mode === "demo"
      ? `Interactive Demo · Block #${blockNumber}`
      : "Node Offline";

  return (
    <header className="navbar">
      <div className="brand">
        <div className="brand-icon">
          <Blocks size={22} />
        </div>
        <div>
          <h1>ChainFund</h1>
          <p>Milestone-Based Crowdfunding & Escrow</p>
        </div>
      </div>

      <div className="nav-actions">
        <div className="network-pill">
          <span className={`dot ${connected ? "" : "offline"}`} />
          <span>{networkLabel}</span>
        </div>

        {accounts.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Wallet size={16} color="#94a3b8" />
            <select
              className="account-select"
              value={selectedAccountIndex}
              onChange={(e) => onSelectAccount(Number(e.target.value))}
              aria-label="Select local wallet account"
            >
              {accounts.map((acc, idx) => (
                <option key={acc.address} value={idx}>
                  Account #{idx} ({shortenAddress(acc.address)}) · {formatEth(acc.balance)} ETH
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          className="btn btn-primary"
          onClick={onOpenCreate}
          disabled={!connected}
        >
          <Plus size={16} />
          Launch Campaign
        </button>
      </div>
    </header>
  );
}
