import { ethers } from "ethers";
import contractConfig from "../contracts/ChainFund.json";

export const LOCAL_RPC_URL = "http://127.0.0.1:8545";

export function shortenAddress(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function formatEth(weiValue) {
  try {
    const val = Number(ethers.formatEther(weiValue));
    return val % 1 === 0 ? val.toFixed(2) : val.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  } catch {
    return "0";
  }
}

export function formatTimeLeft(deadlineSec, nowSec) {
  const diff = Number(deadlineSec) - Number(nowSec);
  if (diff <= 0) return "Ended";
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export async function getLocalProvider() {
  const provider = new ethers.JsonRpcProvider(LOCAL_RPC_URL);
  await provider.getBlockNumber();
  return provider;
}

export function getReadContract(provider) {
  return new ethers.Contract(contractConfig.address, contractConfig.abi, provider);
}

export async function getWriteContract(provider, accountIndex) {
  const signer = await provider.getSigner(accountIndex);
  return new ethers.Contract(contractConfig.address, contractConfig.abi, signer);
}

export async function advanceBlockchainTime(provider, seconds) {
  await provider.send("evm_increaseTime", [seconds]);
  await provider.send("evm_mine", []);
}

export async function fetchRecentEvents(provider) {
  const contract = getReadContract(provider);
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - 500);
  const logs = await provider.getLogs({
    address: contractConfig.address,
    fromBlock,
    toBlock: latestBlock,
  });

  const parsed = [];
  for (const log of logs.reverse()) {
    try {
      const desc = contract.interface.parseLog(log);
      if (!desc) continue;
      parsed.push({
        name: desc.name,
        args: desc.args,
        txHash: log.transactionHash,
        blockNumber: log.blockNumber,
        logIndex: log.index,
      });
    } catch {
      // Ignore unparsed logs
    }
  }
  return parsed;
}
