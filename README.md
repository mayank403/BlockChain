# ChainFund — Decentralized Milestone-Based Crowdfunding & Escrow dApp

ChainFund is a full-stack Ethereum decentralized application (dApp) built with **Solidity**, **Hardhat**, **Ethers.js v6**, and **React + Vite**. It implements trustless milestone-based escrow: backers fund campaigns on-chain, creators can only withdraw funds per milestone after the funding goal is met, and backers can claim full refunds if a campaign expires underfunded or is cancelled.

## Architecture & Highlights

- **Smart Contract (`contracts/ChainFund.sol`)**
  - Written in Solidity `0.8.24` with custom errors, `nonReentrant` protection, and Checks-Effects-Interactions pattern.
  - **Milestone Escrow**: Creators define 1–5 milestones whose percentages must sum to `100%`. Funds remain locked in the contract until `amountRaised >= goal`.
  - **Full On-Chain Refunds**: If `block.timestamp >= deadline` and `amountRaised < goal`, or if the creator cancels an underfunded campaign, backers can call `claimRefund()` to recover 100% of their ETH.
  - **Dust-Free Final Payout**: The final milestone automatically releases `amountRaised - amountWithdrawn` so zero wei is ever stranded in the contract.
- **Automated Test Suite (`test/ChainFund.test.js`)**
  - Covers campaign creation, milestone percentage validation, multi-backer funding, milestone payouts, access control, time-travel deadline expiration, refunds, and cancellation.
- **Interactive React Frontend (`frontend/`)**
  - **100% Self-Contained Local Mode**: Connects directly to the local Hardhat JSON-RPC node (`http://127.0.0.1:8545`) with a built-in **Account Switcher** for pre-funded test accounts—no MetaMask or testnet faucet required.
  - **Live On-Chain Ledger**: Decodes and displays real contract events (`CampaignCreated`, `ContributionReceived`, `MilestoneReleased`, `CampaignCancelled`, `RefundClaimed`) with block numbers and transaction hashes.
  - **Demo Time-Travel**: Fast-forward local blockchain time (`+7 Days`) from the UI to test deadline expiration and refunds immediately.

## Quick Start (One Command)

```bash
npm install
npm --prefix frontend install
npm start
```

`npm start` launches the local Hardhat node, deploys `ChainFund.sol` with 3 seeded sample campaigns, exports the ABI/address to `frontend/src/contracts/ChainFund.json`, and starts the Vite dev server at **http://localhost:5173**.

## Running Tests & Builds

```bash
# Compile Solidity contracts
npm run compile

# Run Hardhat unit tests
npm test

# Build frontend production bundle
npm --prefix frontend run build
```
