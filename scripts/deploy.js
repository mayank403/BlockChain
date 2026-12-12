const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer, backer1, backer2] = await hre.ethers.getSigners();
  console.log("Deploying ChainFund with account:", deployer.address);

  const ChainFund = await hre.ethers.getContractFactory("ChainFund");
  const chainFund = await ChainFund.deploy();
  await chainFund.waitForDeployment();

  const address = await chainFund.getAddress();
  console.log("ChainFund deployed to:", address);

  // Seed 3 realistic sample campaigns so the portfolio UI looks great immediately
  const day = 24 * 60 * 60;

  const tx1 = await chainFund
    .connect(deployer)
    .createCampaign(
      "ZK-Rollup Block Explorer",
      "An open-source, privacy-preserving block explorer with zero-knowledge proof verification and live mempool analytics.",
      "Infrastructure",
      hre.ethers.parseEther("5"),
      14 * day,
      ["Core Indexer & RPC", "ZK Proof Verifier UI", "Mainnet Beta"],
      [30, 40, 30]
    );
  await tx1.wait();

  const tx2 = await chainFund
    .connect(backer1)
    .createCampaign(
      "SolarGrid Community DAO",
      "Tokenized microgrid hardware deployment allowing neighborhoods to co-own solar arrays and settle energy credits on-chain.",
      "Climate",
      hre.ethers.parseEther("4"),
      10 * day,
      ["Hardware Procurement", "Grid Installation & Audit"],
      [50, 50]
    );
  await tx2.wait();

  const tx3 = await chainFund
    .connect(backer2)
    .createCampaign(
      "DeSci Open Lab Notebook",
      "Immutable IPFS + Ethereum timestamping for peer-reviewed lab datasets and reproducible scientific experiments.",
      "Research",
      hre.ethers.parseEther("3"),
      7 * day,
      ["IPFS Pinning Pipeline", "Verification SDK"],
      [40, 60]
    );
  await tx3.wait();

  // Add initial contributions so progress bars & escrow are live
  await (
    await chainFund.connect(backer1).contribute(1, {
      value: hre.ethers.parseEther("2.2"),
    })
  ).wait();
  await (
    await chainFund.connect(backer2).contribute(1, {
      value: hre.ethers.parseEther("1.3"),
    })
  ).wait();
  await (
    await chainFund.connect(deployer).contribute(2, {
      value: hre.ethers.parseEther("4.0"),
    })
  ).wait();

  // Export ABI & contract address for the React frontend
  const artifact = await hre.artifacts.readArtifact("ChainFund");
  const frontendConfigDir = path.join(__dirname, "..", "frontend", "src", "contracts");
  fs.mkdirSync(frontendConfigDir, { recursive: true });

  fs.writeFileSync(
    path.join(frontendConfigDir, "ChainFund.json"),
    JSON.stringify(
      {
        address,
        chainId: 31337,
        abi: artifact.abi,
      },
      null,
      2
    )
  );

  console.log("Exported ABI & address to frontend/src/contracts/ChainFund.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
