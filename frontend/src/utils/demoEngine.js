import { ethers } from "ethers";

function randomTxHash() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return (
    "0x" +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function createDemoEngine() {
  const now = Math.floor(Date.now() / 1000);
  const day = 86400;

  let blockNumber = 7;
  let chainTimestamp = now;

  const accounts = [
    { address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", balance: ethers.parseEther("9996.0") },
    { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", balance: ethers.parseEther("9997.8") },
    { address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", balance: ethers.parseEther("9998.7") },
    { address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", balance: ethers.parseEther("10000.0") },
  ];

  const campaigns = [
    {
      id: 1n,
      creator: accounts[0].address,
      title: "ZK-Rollup Block Explorer",
      description:
        "An open-source, privacy-preserving block explorer with zero-knowledge proof verification and live mempool analytics.",
      category: "Infrastructure",
      goal: ethers.parseEther("5"),
      deadline: BigInt(now + 14 * day),
      amountRaised: ethers.parseEther("3.5"),
      amountWithdrawn: 0n,
      releasedMilestones: 0n,
      milestoneCount: 3n,
      cancelled: false,
      createdAt: BigInt(now),
    },
    {
      id: 2n,
      creator: accounts[1].address,
      title: "SolarGrid Community DAO",
      description:
        "Tokenized microgrid hardware deployment allowing neighborhoods to co-own solar arrays and settle energy credits on-chain.",
      category: "Climate",
      goal: ethers.parseEther("4"),
      deadline: BigInt(now + 10 * day),
      amountRaised: ethers.parseEther("4.0"),
      amountWithdrawn: 0n,
      releasedMilestones: 0n,
      milestoneCount: 2n,
      cancelled: false,
      createdAt: BigInt(now),
    },
    {
      id: 3n,
      creator: accounts[2].address,
      title: "DeSci Open Lab Notebook",
      description:
        "Immutable IPFS + Ethereum timestamping for peer-reviewed lab datasets and reproducible scientific experiments.",
      category: "Research",
      goal: ethers.parseEther("3"),
      deadline: BigInt(now + 7 * day),
      amountRaised: 0n,
      amountWithdrawn: 0n,
      releasedMilestones: 0n,
      milestoneCount: 2n,
      cancelled: false,
      createdAt: BigInt(now),
    },
  ];

  const milestonesMap = {
    "1": [
      { title: "Core Indexer & RPC", percentage: 30n, released: false },
      { title: "ZK Proof Verifier UI", percentage: 40n, released: false },
      { title: "Mainnet Beta", percentage: 30n, released: false },
    ],
    "2": [
      { title: "Hardware Procurement", percentage: 50n, released: false },
      { title: "Grid Installation & Audit", percentage: 50n, released: false },
    ],
    "3": [
      { title: "IPFS Pinning Pipeline", percentage: 40n, released: false },
      { title: "Verification SDK", percentage: 60n, released: false },
    ],
  };

  const contributorsMap = {
    "1": [accounts[1].address, accounts[2].address],
    "2": [accounts[0].address],
    "3": [],
  };

  const contributionsMap = {
    "1": {
      [accounts[1].address.toLowerCase()]: ethers.parseEther("2.2"),
      [accounts[2].address.toLowerCase()]: ethers.parseEther("1.3"),
    },
    "2": {
      [accounts[0].address.toLowerCase()]: ethers.parseEther("4.0"),
    },
    "3": {},
  };

  const events = [
    {
      name: "ContributionReceived",
      args: { campaignId: 2n, contributor: accounts[0].address, amount: ethers.parseEther("4.0") },
      txHash: randomTxHash(),
      blockNumber: 7,
      logIndex: 0,
    },
    {
      name: "ContributionReceived",
      args: { campaignId: 1n, contributor: accounts[2].address, amount: ethers.parseEther("1.3") },
      txHash: randomTxHash(),
      blockNumber: 6,
      logIndex: 0,
    },
    {
      name: "ContributionReceived",
      args: { campaignId: 1n, contributor: accounts[1].address, amount: ethers.parseEther("2.2") },
      txHash: randomTxHash(),
      blockNumber: 5,
      logIndex: 0,
    },
    {
      name: "CampaignCreated",
      args: { campaignId: 3n, creator: accounts[2].address, title: "DeSci Open Lab Notebook", goal: ethers.parseEther("3") },
      txHash: randomTxHash(),
      blockNumber: 4,
      logIndex: 0,
    },
    {
      name: "CampaignCreated",
      args: { campaignId: 2n, creator: accounts[1].address, title: "SolarGrid Community DAO", goal: ethers.parseEther("4") },
      txHash: randomTxHash(),
      blockNumber: 3,
      logIndex: 0,
    },
    {
      name: "CampaignCreated",
      args: { campaignId: 1n, creator: accounts[0].address, title: "ZK-Rollup Block Explorer", goal: ethers.parseEther("5") },
      txHash: randomTxHash(),
      blockNumber: 2,
      logIndex: 0,
    },
  ];

  function recordEvent(name, args) {
    blockNumber += 1;
    events.unshift({
      name,
      args,
      txHash: randomTxHash(),
      blockNumber,
      logIndex: 0,
    });
  }

  return {
    getState() {
      return {
        blockNumber,
        chainTimestamp,
        accounts: accounts.map((a) => ({ ...a })),
        campaigns: [...campaigns].reverse(),
        events: [...events],
      };
    },

    readContract: {
      async getAllCampaigns() {
        return [...campaigns];
      },
      async getMilestones(campaignId) {
        return milestonesMap[campaignId.toString()] || [];
      },
      async getContributors(campaignId) {
        return contributorsMap[campaignId.toString()] || [];
      },
      async contributions(campaignId, addr) {
        const map = contributionsMap[campaignId.toString()] || {};
        return map[addr.toLowerCase()] || 0n;
      },
    },

    async createCampaign(accountIndex, data) {
      const creator = accounts[accountIndex].address;
      const id = BigInt(campaigns.length + 1);
      const goal = ethers.parseEther(data.goalEth);
      campaigns.push({
        id,
        creator,
        title: data.title,
        description: data.description,
        category: data.category,
        goal,
        deadline: BigInt(chainTimestamp + data.durationSeconds),
        amountRaised: 0n,
        amountWithdrawn: 0n,
        releasedMilestones: 0n,
        milestoneCount: BigInt(data.milestoneTitles.length),
        cancelled: false,
        createdAt: BigInt(chainTimestamp),
      });
      milestonesMap[id.toString()] = data.milestoneTitles.map((title, i) => ({
        title,
        percentage: BigInt(data.milestonePercentages[i]),
        released: false,
      }));
      contributorsMap[id.toString()] = [];
      contributionsMap[id.toString()] = {};
      recordEvent("CampaignCreated", { campaignId: id, creator, title: data.title, goal });
    },

    async contribute(accountIndex, campaignId, amountEth) {
      const c = campaigns.find((x) => x.id === campaignId);
      if (!c) throw new Error("Campaign not found");
      if (c.cancelled) throw new Error("Campaign is cancelled");
      if (chainTimestamp >= Number(c.deadline)) throw new Error("Campaign has ended");

      const val = ethers.parseEther(amountEth);
      if (val <= 0n) throw new Error("Amount must be > 0");
      if (accounts[accountIndex].balance < val) throw new Error("Insufficient ETH balance");

      accounts[accountIndex].balance -= val;
      const addr = accounts[accountIndex].address;
      const key = addr.toLowerCase();
      const idStr = campaignId.toString();

      if (!contributionsMap[idStr][key]) {
        contributorsMap[idStr].push(addr);
        contributionsMap[idStr][key] = 0n;
      }
      contributionsMap[idStr][key] += val;
      c.amountRaised += val;

      recordEvent("ContributionReceived", { campaignId, contributor: addr, amount: val });
    },

    async releaseMilestone(accountIndex, campaignId, milestoneIndex) {
      const c = campaigns.find((x) => x.id === campaignId);
      const addr = accounts[accountIndex].address;
      if (!c) throw new Error("Campaign not found");
      if (c.creator.toLowerCase() !== addr.toLowerCase()) throw new Error("Only creator can release");
      if (c.amountRaised < c.goal) throw new Error("Funding goal not reached yet");

      const ms = milestonesMap[campaignId.toString()];
      const m = ms[milestoneIndex];
      if (!m || m.released) throw new Error("Milestone already released");

      m.released = true;
      c.releasedMilestones += 1n;

      const payout =
        c.releasedMilestones === c.milestoneCount
          ? c.amountRaised - c.amountWithdrawn
          : (c.amountRaised * m.percentage) / 100n;

      c.amountWithdrawn += payout;
      accounts[accountIndex].balance += payout;

      recordEvent("MilestoneReleased", { campaignId, milestoneIndex: BigInt(milestoneIndex), title: m.title, amount: payout });
    },

    async cancelCampaign(accountIndex, campaignId) {
      const c = campaigns.find((x) => x.id === campaignId);
      const addr = accounts[accountIndex].address;
      if (!c) throw new Error("Campaign not found");
      if (c.creator.toLowerCase() !== addr.toLowerCase()) throw new Error("Only creator can cancel");
      if (c.amountRaised >= c.goal) throw new Error("Cannot cancel a funded campaign");

      c.cancelled = true;
      recordEvent("CampaignCancelled", { campaignId });
    },

    async claimRefund(accountIndex, campaignId) {
      const c = campaigns.find((x) => x.id === campaignId);
      if (!c) throw new Error("Campaign not found");
      if (!c.cancelled && (chainTimestamp < Number(c.deadline) || c.amountRaised >= c.goal)) {
        throw new Error("Campaign is still active or reached its goal");
      }
      const addr = accounts[accountIndex].address;
      const key = addr.toLowerCase();
      const amount = contributionsMap[campaignId.toString()][key] || 0n;
      if (amount === 0n) throw new Error("Nothing to refund");

      contributionsMap[campaignId.toString()][key] = 0n;
      accounts[accountIndex].balance += amount;
      recordEvent("RefundClaimed", { campaignId, contributor: addr, amount });
    },

    advanceTime(days) {
      chainTimestamp += days * day;
      blockNumber += 1;
    },
  };
}
