// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ChainFund
 * @notice Decentralized milestone-based crowdfunding and escrow protocol.
 *         Funds are held in contract escrow until the funding goal is met,
 *         then released per milestone. If the campaign fails or is cancelled,
 *         backers can claim a full on-chain refund.
 */
contract ChainFund {
    struct Milestone {
        string title;
        uint256 percentage; // Out of 100
        bool released;
    }

    struct Campaign {
        uint256 id;
        address creator;
        string title;
        string description;
        string category;
        uint256 goal;
        uint256 deadline;
        uint256 amountRaised;
        uint256 amountWithdrawn;
        uint256 releasedMilestones;
        uint256 milestoneCount;
        bool cancelled;
        uint256 createdAt;
    }

    error InvalidGoal();
    error InvalidDuration();
    error EmptyTitle();
    error InvalidMilestones();
    error CampaignNotFound();
    error CampaignCancelledError();
    error CampaignEnded();
    error CampaignStillActive();
    error GoalNotReached();
    error GoalAlreadyReached();
    error NotCreator();
    error ZeroContribution();
    error NothingToRefund();
    error MilestoneNotFound();
    error MilestoneAlreadyReleased();
    error FundsAlreadyWithdrawn();
    error ReentrancyDetected();
    error TransferFailed();

    event CampaignCreated(
        uint256 indexed campaignId,
        address indexed creator,
        string title,
        uint256 goal,
        uint256 deadline,
        uint256 milestoneCount
    );

    event ContributionReceived(
        uint256 indexed campaignId,
        address indexed contributor,
        uint256 amount,
        uint256 totalRaised
    );

    event MilestoneReleased(
        uint256 indexed campaignId,
        uint256 indexed milestoneIndex,
        string title,
        uint256 amount
    );

    event CampaignCancelled(uint256 indexed campaignId);

    event RefundClaimed(
        uint256 indexed campaignId,
        address indexed contributor,
        uint256 amount
    );

    uint256 public campaignCount;
    mapping(uint256 => Campaign) private campaigns;
    mapping(uint256 => Milestone[]) private campaignMilestones;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    mapping(uint256 => address[]) private campaignContributors;
    mapping(uint256 => mapping(address => bool)) private hasContributed;

    uint256 private _locked = 1;

    modifier nonReentrant() {
        if (_locked != 1) revert ReentrancyDetected();
        _locked = 2;
        _;
        _locked = 1;
    }

    modifier campaignExists(uint256 campaignId) {
        if (campaignId == 0 || campaignId > campaignCount) {
            revert CampaignNotFound();
        }
        _;
    }

    /**
     * @notice Create a new milestone-based crowdfunding campaign.
     */
    function createCampaign(
        string calldata title,
        string calldata description,
        string calldata category,
        uint256 goalWei,
        uint256 durationSeconds,
        string[] calldata milestoneTitles,
        uint256[] calldata milestonePercentages
    ) external returns (uint256) {
        if (bytes(title).length == 0) revert EmptyTitle();
        if (goalWei == 0) revert InvalidGoal();
        if (durationSeconds < 60 || durationSeconds > 365 days) {
            revert InvalidDuration();
        }
        if (
            milestoneTitles.length == 0 ||
            milestoneTitles.length > 5 ||
            milestoneTitles.length != milestonePercentages.length
        ) {
            revert InvalidMilestones();
        }

        uint256 totalPct = 0;
        for (uint256 i = 0; i < milestonePercentages.length; i++) {
            if (bytes(milestoneTitles[i]).length == 0 || milestonePercentages[i] == 0) {
                revert InvalidMilestones();
            }
            totalPct += milestonePercentages[i];
        }
        if (totalPct != 100) revert InvalidMilestones();

        campaignCount += 1;
        uint256 id = campaignCount;
        uint256 deadline = block.timestamp + durationSeconds;

        campaigns[id] = Campaign({
            id: id,
            creator: msg.sender,
            title: title,
            description: description,
            category: category,
            goal: goalWei,
            deadline: deadline,
            amountRaised: 0,
            amountWithdrawn: 0,
            releasedMilestones: 0,
            milestoneCount: milestoneTitles.length,
            cancelled: false,
            createdAt: block.timestamp
        });

        for (uint256 i = 0; i < milestoneTitles.length; i++) {
            campaignMilestones[id].push(
                Milestone({
                    title: milestoneTitles[i],
                    percentage: milestonePercentages[i],
                    released: false
                })
            );
        }

        emit CampaignCreated(
            id,
            msg.sender,
            title,
            goalWei,
            deadline,
            milestoneTitles.length
        );

        return id;
    }

    /**
     * @notice Contribute ETH to an active campaign.
     */
    function contribute(uint256 campaignId)
        external
        payable
        nonReentrant
        campaignExists(campaignId)
    {
        Campaign storage c = campaigns[campaignId];
        if (c.cancelled) revert CampaignCancelledError();
        if (block.timestamp >= c.deadline) revert CampaignEnded();
        if (msg.value == 0) revert ZeroContribution();

        if (!hasContributed[campaignId][msg.sender]) {
            hasContributed[campaignId][msg.sender] = true;
            campaignContributors[campaignId].push(msg.sender);
        }

        contributions[campaignId][msg.sender] += msg.value;
        c.amountRaised += msg.value;

        emit ContributionReceived(
            campaignId,
            msg.sender,
            msg.value,
            c.amountRaised
        );
    }

    /**
     * @notice Release a milestone payout to the campaign creator once the funding goal is met.
     */
    function releaseMilestone(uint256 campaignId, uint256 milestoneIndex)
        external
        nonReentrant
        campaignExists(campaignId)
    {
        Campaign storage c = campaigns[campaignId];
        if (msg.sender != c.creator) revert NotCreator();
        if (c.cancelled) revert CampaignCancelledError();
        if (c.amountRaised < c.goal) revert GoalNotReached();
        if (milestoneIndex >= c.milestoneCount) revert MilestoneNotFound();

        Milestone storage m = campaignMilestones[campaignId][milestoneIndex];
        if (m.released) revert MilestoneAlreadyReleased();

        m.released = true;
        c.releasedMilestones += 1;

        uint256 payout;
        if (c.releasedMilestones == c.milestoneCount) {
            payout = c.amountRaised - c.amountWithdrawn;
        } else {
            payout = (c.amountRaised * m.percentage) / 100;
        }

        c.amountWithdrawn += payout;

        (bool ok, ) = payable(c.creator).call{value: payout}("");
        if (!ok) revert TransferFailed();

        emit MilestoneReleased(campaignId, milestoneIndex, m.title, payout);
    }

    /**
     * @notice Cancel an underfunded campaign so contributors can claim refunds immediately.
     */
    function cancelCampaign(uint256 campaignId)
        external
        campaignExists(campaignId)
    {
        Campaign storage c = campaigns[campaignId];
        if (msg.sender != c.creator) revert NotCreator();
        if (c.cancelled) revert CampaignCancelledError();
        if (c.amountWithdrawn > 0) revert FundsAlreadyWithdrawn();
        if (c.amountRaised >= c.goal) revert GoalAlreadyReached();

        c.cancelled = true;
        emit CampaignCancelled(campaignId);
    }

    /**
     * @notice Claim a full refund if the campaign was cancelled or missed its goal by the deadline.
     */
    function claimRefund(uint256 campaignId)
        external
        nonReentrant
        campaignExists(campaignId)
    {
        Campaign storage c = campaigns[campaignId];
        if (!c.cancelled) {
            if (block.timestamp < c.deadline) revert CampaignStillActive();
            if (c.amountRaised >= c.goal) revert GoalAlreadyReached();
        }

        uint256 amount = contributions[campaignId][msg.sender];
        if (amount == 0) revert NothingToRefund();

        contributions[campaignId][msg.sender] = 0;

        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();

        emit RefundClaimed(campaignId, msg.sender, amount);
    }

    function getCampaign(uint256 campaignId)
        external
        view
        campaignExists(campaignId)
        returns (Campaign memory)
    {
        return campaigns[campaignId];
    }

    function getMilestones(uint256 campaignId)
        external
        view
        campaignExists(campaignId)
        returns (Milestone[] memory)
    {
        return campaignMilestones[campaignId];
    }

    function getContributors(uint256 campaignId)
        external
        view
        campaignExists(campaignId)
        returns (address[] memory)
    {
        return campaignContributors[campaignId];
    }

    function getAllCampaigns() external view returns (Campaign[] memory) {
        Campaign[] memory list = new Campaign[](campaignCount);
        for (uint256 i = 1; i <= campaignCount; i++) {
            list[i - 1] = campaigns[i];
        }
        return list;
    }
}
