import React, { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import { FastForward, RefreshCw, Search } from "lucide-react";
import Navbar from "./components/Navbar";
import CampaignCard from "./components/CampaignCard";
import CreateCampaignModal from "./components/CreateCampaignModal";
import CampaignDetailModal from "./components/CampaignDetailModal";
import ActivityFeed from "./components/ActivityFeed";
import {
  advanceBlockchainTime,
  fetchRecentEvents,
  formatEth,
  getLocalProvider,
  getReadContract,
  getWriteContract,
} from "./utils/blockchain";
import { createDemoEngine } from "./utils/demoEngine";

export default function App() {
  const [provider, setProvider] = useState(null);
  const [demoEngine, setDemoEngine] = useState(null);
  const [mode, setMode] = useState("connecting");
  const [connected, setConnected] = useState(false);
  const [blockNumber, setBlockNumber] = useState(0);
  const [chainTimestamp, setChainTimestamp] = useState(Math.floor(Date.now() / 1000));
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountIndex, setSelectedAccountIndex] = useState(0);
  const [campaigns, setCampaigns] = useState([]);
  const [events, setEvents] = useState([]);
  const [tab, setTab] = useState("campaigns");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => setToast(null), 4200);
  }, []);

  const syncDemoState = useCallback((engine) => {
    const state = engine.getState();
    setAccounts(state.accounts);
    setBlockNumber(state.blockNumber);
    setChainTimestamp(state.chainTimestamp);
    setCampaigns(state.campaigns);
    setEvents(state.events);
    setConnected(true);
    setMode("demo");
    setSelectedCampaign((prev) => {
      if (!prev) return null;
      return state.campaigns.find((c) => c.id === prev.id) || null;
    });
  }, []);

  const refreshChainState = useCallback(async (prov) => {
    if (mode === "demo" && demoEngine) {
      syncDemoState(demoEngine);
      return;
    }
    const activeProvider = prov || provider;
    if (!activeProvider) return;
    try {
      const [blkNum, block, signerList] = await Promise.all([
        activeProvider.getBlockNumber(),
        activeProvider.getBlock("latest"),
        activeProvider.listAccounts(),
      ]);

      const sliced = signerList.slice(0, 6);
      const balances = await Promise.all(
        sliced.map((s) => activeProvider.getBalance(s.address))
      );

      setAccounts(
        sliced.map((s, idx) => ({
          address: s.address,
          balance: balances[idx],
        }))
      );
      setBlockNumber(blkNum);
      if (block) setChainTimestamp(Number(block.timestamp));

      const readContract = getReadContract(activeProvider);
      const [allCampaigns, recentEvents] = await Promise.all([
        readContract.getAllCampaigns(),
        fetchRecentEvents(activeProvider),
      ]);

      setCampaigns([...allCampaigns].reverse());
      setEvents(recentEvents);
      setConnected(true);
      setMode("hardhat");

      setSelectedCampaign((prev) => {
        if (!prev) return null;
        return allCampaigns.find((c) => c.id === prev.id) || null;
      });
    } catch (err) {
      console.error("Failed to sync with Hardhat node:", err);
      setConnected(false);
    }
  }, [provider, mode, demoEngine, syncDemoState]);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const prov = await getLocalProvider();
        if (!mounted) return;
        setProvider(prov);
        await refreshChainState(prov);
      } catch {
        if (!mounted) return;
        const engine = createDemoEngine();
        setDemoEngine(engine);
        syncDemoState(engine);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  async function runTx(actionFn, demoFn, successMsg) {
    setBusy(true);
    try {
      if (mode === "demo" && demoEngine) {
        await demoFn(demoEngine);
        syncDemoState(demoEngine);
        showToast(successMsg);
      } else if (provider) {
        const contract = await getWriteContract(provider, selectedAccountIndex);
        const tx = await actionFn(contract);
        await tx.wait();
        await refreshChainState(provider);
        showToast(successMsg);
      }
    } catch (err) {
      const msg = err?.shortMessage || err?.reason || err?.message || "Transaction failed";
      showToast(msg, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCampaign(data) {
    await runTx(
      (contract) =>
        contract.createCampaign(
          data.title,
          data.description,
          data.category,
          ethers.parseEther(data.goalEth),
          data.durationSeconds,
          data.milestoneTitles,
          data.milestonePercentages
        ),
      (engine) => engine.createCampaign(selectedAccountIndex, data),
      `Campaign "${data.title}" deployed on-chain!`
    );
    setShowCreate(false);
  }

  async function handleContribute(campaignId, amountEth) {
    await runTx(
      (contract) =>
        contract.contribute(campaignId, {
          value: ethers.parseEther(amountEth),
        }),
      (engine) => engine.contribute(selectedAccountIndex, campaignId, amountEth),
      `Contributed ${amountEth} ETH to Campaign #${campaignId}`
    );
  }

  async function handleReleaseMilestone(campaignId, milestoneIndex) {
    await runTx(
      (contract) => contract.releaseMilestone(campaignId, milestoneIndex),
      (engine) => engine.releaseMilestone(selectedAccountIndex, campaignId, milestoneIndex),
      `Milestone #${milestoneIndex + 1} released from escrow!`
    );
  }

  async function handleCancelCampaign(campaignId) {
    await runTx(
      (contract) => contract.cancelCampaign(campaignId),
      (engine) => engine.cancelCampaign(selectedAccountIndex, campaignId),
      `Campaign #${campaignId} cancelled. Backers can now claim refunds.`
    );
  }

  async function handleClaimRefund(campaignId) {
    await runTx(
      (contract) => contract.claimRefund(campaignId),
      (engine) => engine.claimRefund(selectedAccountIndex, campaignId),
      `Refund claimed from Campaign #${campaignId}!`
    );
  }

  async function handleTimeTravel(days) {
    if (mode === "demo" && demoEngine) {
      demoEngine.advanceTime(days);
      syncDemoState(demoEngine);
      showToast(`Fast-forwarded demo blockchain by +${days} days`);
      return;
    }
    if (!provider) return;
    try {
      await advanceBlockchainTime(provider, days * 86400);
      await refreshChainState(provider);
      showToast(`Fast-forwarded local blockchain by +${days} days`);
    } catch (err) {
      showToast(err?.message || "Time travel failed", true);
    }
  }

  const totalEscrow = campaigns.reduce(
    (sum, c) => sum + (c.amountRaised - c.amountWithdrawn),
    0n
  );
  const totalRaised = campaigns.reduce((sum, c) => sum + c.amountRaised, 0n);
  const fundedCount = campaigns.filter((c) => c.amountRaised >= c.goal).length;
  const currentAddress = accounts[selectedAccountIndex]?.address || "";
  const readContract =
    mode === "demo" && demoEngine
      ? demoEngine.readContract
      : provider
      ? getReadContract(provider)
      : null;

  const filteredCampaigns = campaigns.filter((c) => {
    const matchesSearch =
      !searchQuery.trim() ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    const goalMet = c.amountRaised >= c.goal;
    const expired = Number(chainTimestamp) >= Number(c.deadline);
    if (statusFilter === "active") return !c.cancelled && !goalMet && !expired;
    if (statusFilter === "funded") return !c.cancelled && goalMet;
    if (statusFilter === "ended") return c.cancelled || (expired && !goalMet);
    return true;
  });

  return (
    <div className="container">
      <Navbar
        connected={connected}
        mode={mode}
        blockNumber={blockNumber}
        accounts={accounts}
        selectedAccountIndex={selectedAccountIndex}
        onSelectAccount={setSelectedAccountIndex}
        onOpenCreate={() => setShowCreate(true)}
      />

      {!connected ? (
        <div className="empty-state">
          <h2 style={{ marginBottom: 8 }}>Local Hardhat Node Not Detected</h2>
          <p style={{ marginBottom: 16 }}>
            Start the local blockchain and deploy the contract by running{" "}
            <code className="mono">npm start</code> in the project root, then click Refresh.
          </p>
          <button
            className="btn btn-primary"
            onClick={async () => {
              try {
                const prov = await getLocalProvider();
                setProvider(prov);
                await refreshChainState(prov);
              } catch {
                showToast("Still cannot reach http://127.0.0.1:8545", true);
              }
            }}
          >
            <RefreshCw size={16} /> Retry Connection
          </button>
        </div>
      ) : (
        <>
          <div className="guide-banner">
            <div className="guide-step">
              <div className="guide-num">1</div>
              <div>
                <h4>Pick a Wallet Account</h4>
                <p>Switch between pre-funded test accounts in the top bar—no MetaMask needed.</p>
              </div>
            </div>
            <div className="guide-step">
              <div className="guide-num">2</div>
              <div>
                <h4>Fund or Launch</h4>
                <p>Click any project to back it with ETH, or launch your own milestone campaign.</p>
              </div>
            </div>
            <div className="guide-step">
              <div className="guide-num">3</div>
              <div>
                <h4>Escrow & Refunds</h4>
                <p>Creators release milestones once funded; backers get full refunds if a goal is missed.</p>
              </div>
            </div>
          </div>

          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Campaigns</div>
              <div className="stat-value">{campaigns.length}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total ETH Pledged</div>
              <div className="stat-value">{formatEth(totalRaised)} ETH</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Locked in Escrow</div>
              <div className="stat-value">{formatEth(totalEscrow)} ETH</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Funded Projects</div>
              <div className="stat-value">{fundedCount}</div>
            </div>
          </div>

          <div className="toolbar">
            <div className="tabs">
              <button
                className={`tab-btn ${tab === "campaigns" ? "active" : ""}`}
                onClick={() => setTab("campaigns")}
              >
                Campaigns ({campaigns.length})
              </button>
              <button
                className={`tab-btn ${tab === "activity" ? "active" : ""}`}
                onClick={() => setTab("activity")}
              >
                On-Chain Ledger ({events.length})
              </button>
            </div>

            <div className="demo-tools">
              <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                Demo Time-Travel:
              </span>
              <button
                className="btn btn-secondary"
                style={{ padding: "6px 11px", fontSize: "0.8rem" }}
                onClick={() => handleTimeTravel(7)}
              >
                <FastForward size={14} /> +7 Days
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: "6px 11px", fontSize: "0.8rem" }}
                onClick={() => refreshChainState(provider)}
                title="Refresh chain state"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {tab === "campaigns" ? (
            <>
              <div className="filter-bar">
                <div className="filter-pills">
                  {[
                    { id: "all", label: "All" },
                    { id: "active", label: "Active" },
                    { id: "funded", label: "Goal Reached" },
                    { id: "ended", label: "Expired / Cancelled" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      className={`filter-pill ${statusFilter === f.id ? "active" : ""}`}
                      onClick={() => setStatusFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="search-box">
                  <Search size={15} className="search-icon" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search campaigns or category..."
                  />
                </div>
              </div>

              {filteredCampaigns.length === 0 ? (
                <div className="empty-state">
                  <p>No matching campaigns found. Try another filter or launch a new campaign!</p>
                </div>
              ) : (
                <div className="campaign-grid">
                  {filteredCampaigns.map((c) => (
                    <CampaignCard
                      key={c.id.toString()}
                      campaign={c}
                      nowSec={chainTimestamp}
                      currentAddress={currentAddress}
                      onSelect={setSelectedCampaign}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <ActivityFeed events={events} />
          )}
        </>
      )}

      {showCreate && (
        <CreateCampaignModal
          onClose={() => setShowCreate(false)}
          onCreate={handleCreateCampaign}
          busy={busy}
        />
      )}

      {selectedCampaign && (
        <CampaignDetailModal
          campaign={selectedCampaign}
          nowSec={chainTimestamp}
          currentAddress={currentAddress}
          readContract={readContract}
          onClose={() => setSelectedCampaign(null)}
          onContribute={handleContribute}
          onReleaseMilestone={handleReleaseMilestone}
          onCancelCampaign={handleCancelCampaign}
          onClaimRefund={handleClaimRefund}
          busy={busy}
        />
      )}

      {toast && (
        <div className={`toast ${toast.isError ? "error" : ""}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
