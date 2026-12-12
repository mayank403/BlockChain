const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("ChainFund", function () {
  async function deployFixture() {
    const [creator, backer1, backer2, outsider] = await ethers.getSigners();
    const ChainFund = await ethers.getContractFactory("ChainFund");
    const chainFund = await ChainFund.deploy();
    await chainFund.waitForDeployment();
    return { chainFund, creator, backer1, backer2, outsider };
  }

  it("creates a campaign with valid milestones and emits CampaignCreated", async function () {
    const { chainFund, creator } = await deployFixture();
    const goal = ethers.parseEther("5");
    const duration = 7 * 24 * 60 * 60;

    await expect(
      chainFund
        .connect(creator)
        .createCampaign(
          "Open-Source ZK Wallet",
          "Privacy-preserving smart wallet",
          "Infrastructure",
          goal,
          duration,
          ["Prototype", "Audit & Launch"],
          [40, 60]
        )
    ).to.emit(chainFund, "CampaignCreated");

    const campaign = await chainFund.getCampaign(1);
    expect(campaign.creator).to.equal(creator.address);
    expect(campaign.goal).to.equal(goal);
    expect(campaign.milestoneCount).to.equal(2n);

    const milestones = await chainFund.getMilestones(1);
    expect(milestones.length).to.equal(2);
    expect(milestones[0].title).to.equal("Prototype");
    expect(milestones[1].percentage).to.equal(60n);
  });

  it("rejects campaigns whose milestone percentages do not sum to 100", async function () {
    const { chainFund, creator } = await deployFixture();
    await expect(
      chainFund
        .connect(creator)
        .createCampaign(
          "Bad Milestones",
          "Invalid split",
          "DeFi",
          ethers.parseEther("1"),
          3600,
          ["M1", "M2"],
          [40, 50]
        )
    ).to.be.revertedWithCustomError(chainFund, "InvalidMilestones");
  });

  it("accepts contributions and releases milestone payouts when goal is reached", async function () {
    const { chainFund, creator, backer1, backer2 } = await deployFixture();
    const goal = ethers.parseEther("4");

    await chainFund
      .connect(creator)
      .createCampaign(
        "Solar Microgrid DAO",
        "Community energy grid",
        "Climate",
        goal,
        3600,
        ["Hardware", "Deployment"],
        [25, 75]
      );

    await chainFund.connect(backer1).contribute(1, { value: ethers.parseEther("1.5") });
    await chainFund.connect(backer2).contribute(1, { value: ethers.parseEther("2.5") });

    const campaign = await chainFund.getCampaign(1);
    expect(campaign.amountRaised).to.equal(goal);

    const beforeBal = await ethers.provider.getBalance(creator.address);
    const tx1 = await chainFund.connect(creator).releaseMilestone(1, 0);
    const receipt1 = await tx1.wait();
    const gas1 = receipt1.gasUsed * receipt1.gasPrice;
    const afterBal1 = await ethers.provider.getBalance(creator.address);

    expect(afterBal1 - beforeBal + gas1).to.equal(ethers.parseEther("1"));

    const tx2 = await chainFund.connect(creator).releaseMilestone(1, 1);
    const receipt2 = await tx2.wait();
    const gas2 = receipt2.gasUsed * receipt2.gasPrice;
    const afterBal2 = await ethers.provider.getBalance(creator.address);

    expect(afterBal2 - afterBal1 + gas2).to.equal(ethers.parseEther("3"));
    expect(await ethers.provider.getBalance(await chainFund.getAddress())).to.equal(0n);
  });

  it("prevents milestone release before goal is reached or by non-creator", async function () {
    const { chainFund, creator, backer1 } = await deployFixture();
    await chainFund
      .connect(creator)
      .createCampaign(
        "Underfunded",
        "Needs more ETH",
        "Social",
        ethers.parseEther("10"),
        3600,
        ["Full"],
        [100]
      );

    await chainFund.connect(backer1).contribute(1, { value: ethers.parseEther("2") });

    await expect(
      chainFund.connect(creator).releaseMilestone(1, 0)
    ).to.be.revertedWithCustomError(chainFund, "GoalNotReached");

    await expect(
      chainFund.connect(backer1).releaseMilestone(1, 0)
    ).to.be.revertedWithCustomError(chainFund, "NotCreator");
  });

  it("allows full refunds after deadline if goal was not met", async function () {
    const { chainFund, creator, backer1 } = await deployFixture();
    await chainFund
      .connect(creator)
      .createCampaign(
        "Expired Project",
        "Will miss goal",
        "Gaming",
        ethers.parseEther("10"),
        3600,
        ["Launch"],
        [100]
      );

    const contribution = ethers.parseEther("2");
    await chainFund.connect(backer1).contribute(1, { value: contribution });

    // Too early for refund
    await expect(
      chainFund.connect(backer1).claimRefund(1)
    ).to.be.revertedWithCustomError(chainFund, "CampaignStillActive");

    // Fast-forward past deadline
    await time.increase(3601);

    const beforeBal = await ethers.provider.getBalance(backer1.address);
    const tx = await chainFund.connect(backer1).claimRefund(1);
    const receipt = await tx.wait();
    const gas = receipt.gasUsed * receipt.gasPrice;
    const afterBal = await ethers.provider.getBalance(backer1.address);

    expect(afterBal - beforeBal + gas).to.equal(contribution);

    // Cannot double-claim
    await expect(
      chainFund.connect(backer1).claimRefund(1)
    ).to.be.revertedWithCustomError(chainFund, "NothingToRefund");
  });

  it("allows creator to cancel underfunded campaign and enables immediate refunds", async function () {
    const { chainFund, creator, backer1 } = await deployFixture();
    await chainFund
      .connect(creator)
      .createCampaign(
        "Cancelled Project",
        "Pivot",
        "DeFi",
        ethers.parseEther("5"),
        86400,
        ["V1"],
        [100]
      );

    await chainFund.connect(backer1).contribute(1, { value: ethers.parseEther("1") });
    await expect(chainFund.connect(creator).cancelCampaign(1)).to.emit(
      chainFund,
      "CampaignCancelled"
    );

    await expect(chainFund.connect(backer1).claimRefund(1)).to.emit(
      chainFund,
      "RefundClaimed"
    );
  });
});
