// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title SolvStaking — lock sUSD, earn a fixed APR in USDC
 * @notice Stake sUSD for a fixed lock and earn a fixed APR, paid in USDC:
 *           30 days  →  5.60% APR
 *           90 days  → 12.60% APR
 *          180 days  → 19.30% APR
 *          360 days  → 26.20% APR
 *
 *         The full reward for a stake is fixed when you stake
 *         (amount × APR × lock / 365 days) and accrues linearly until unlock.
 *         Every stake is fully pre-funded: a new stake is only accepted if the
 *         contract already holds enough unreserved USDC to pay its full reward.
 *         So every promised reward is backed by USDC sitting in this contract.
 *
 *         - Claim accrued rewards any time.
 *         - Withdraw sUSD after the lock ends (pays any remaining reward too).
 *         - The owner funds the USDC reward pool and can pause NEW stakes.
 *         - The owner can NEVER touch staked sUSD or USDC reserved for stakers;
 *           only unreserved USDC can be withdrawn.
 *
 *         Unaudited. Get an independent audit before holding meaningful value.
 */

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
}

contract SolvStaking {
    struct Position {
        uint128 amount; // sUSD staked
        uint128 reward; // total USDC reward for the full lock
        uint128 claimed; // USDC reward already paid
        uint64 startAt;
        uint64 unlockAt;
        uint8 tier;
        bool withdrawn;
    }

    uint256 private constant BPS = 10_000;
    uint256 private constant YEAR = 365 days;

    address public immutable stakingToken; // sUSD
    address public immutable rewardToken; // USDC

    address public owner;
    address public pendingOwner;
    bool public stakingPaused;

    uint256 public totalStaked; // sUSD currently staked
    uint256 public totalRewardDebt; // USDC promised to stakers and not yet paid
    mapping(address => uint256) public stakedOf;
    mapping(address => Position[]) private _positions;

    event Staked(address indexed user, uint256 indexed positionId, uint256 amount, uint8 tier, uint256 reward, uint256 unlockAt);
    event RewardClaimed(address indexed user, uint256 indexed positionId, uint256 amount);
    event Withdrawn(address indexed user, uint256 indexed positionId, uint256 amount);
    event RewardsFunded(address indexed from, uint256 amount);
    event UnreservedWithdrawn(address indexed to, uint256 amount);
    event StakingPaused(bool paused);
    event Recovered(address indexed token, address indexed to, uint256 amount);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    uint256 private _locked = 1;

    modifier nonReentrant() {
        require(_locked == 1, "Staking: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Staking: caller is not owner");
        _;
    }

    /// @param susd  USD Solv (sUSD) contract address
    /// @param usdc  Canonical USDC on Robinhood Chain: 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65
    constructor(address susd, address usdc) {
        require(susd.code.length > 0 && usdc.code.length > 0, "Staking: bad token");
        require(susd != usdc, "Staking: same token");
        stakingToken = susd;
        rewardToken = usdc;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ------------------------------------------------------------- Tiers

    function lockDuration(uint8 tier) public pure returns (uint256) {
        if (tier == 0) return 30 days;
        if (tier == 1) return 90 days;
        if (tier == 2) return 180 days;
        if (tier == 3) return 360 days;
        revert("Staking: bad tier");
    }

    /// @notice APR in basis points (560 = 5.60%).
    function aprBps(uint8 tier) public pure returns (uint256) {
        if (tier == 0) return 560;
        if (tier == 1) return 1260;
        if (tier == 2) return 1930;
        if (tier == 3) return 2620;
        revert("Staking: bad tier");
    }

    /// @notice Full USDC reward for staking `amount` in `tier`.
    function quoteReward(uint256 amount, uint8 tier) public pure returns (uint256) {
        return (amount * aprBps(tier) * lockDuration(tier)) / (BPS * YEAR);
    }

    // -------------------------------------------------------------- Views

    /// @notice USDC in the contract that is not reserved for stakers.
    function availableRewards() public view returns (uint256) {
        uint256 bal = IERC20(rewardToken).balanceOf(address(this));
        return bal > totalRewardDebt ? bal - totalRewardDebt : 0;
    }

    function positionCount(address account) external view returns (uint256) {
        return _positions[account].length;
    }

    function positionOf(address account, uint256 id)
        external
        view
        returns (
            uint256 amount,
            uint256 reward,
            uint256 claimed,
            uint256 startAt,
            uint256 unlockAt,
            uint8 tier,
            bool withdrawn
        )
    {
        Position storage p = _positions[account][id];
        return (p.amount, p.reward, p.claimed, p.startAt, p.unlockAt, p.tier, p.withdrawn);
    }

    function claimableOf(address account, uint256 id) public view returns (uint256) {
        return _claimable(_positions[account][id]);
    }

    /// @notice Total USDC the account can claim right now across all stakes.
    function earned(address account) external view returns (uint256 total) {
        Position[] storage ps = _positions[account];
        for (uint256 i = 0; i < ps.length; i++) {
            total += _claimable(ps[i]);
        }
    }

    // ------------------------------------------------------------ Staking

    function stake(uint256 amount, uint8 tier) external nonReentrant returns (uint256 id) {
        require(!stakingPaused, "Staking: new stakes paused");
        require(amount > 0, "Staking: zero amount");
        require(amount <= type(uint128).max / 4, "Staking: amount too large");

        uint256 reward = quoteReward(amount, tier);
        require(reward > 0, "Staking: amount too small");
        require(availableRewards() >= reward, "Staking: reward pool too low");

        uint256 before = IERC20(stakingToken).balanceOf(address(this));
        _safeTransferFrom(stakingToken, msg.sender, address(this), amount);
        require(IERC20(stakingToken).balanceOf(address(this)) - before == amount, "Staking: bad transfer");

        uint256 unlockAt = block.timestamp + lockDuration(tier);
        totalStaked += amount;
        totalRewardDebt += reward;
        stakedOf[msg.sender] += amount;

        id = _positions[msg.sender].length;
        _positions[msg.sender].push(
            Position({
                amount: uint128(amount),
                reward: uint128(reward),
                claimed: 0,
                startAt: uint64(block.timestamp),
                unlockAt: uint64(unlockAt),
                tier: tier,
                withdrawn: false
            })
        );
        emit Staked(msg.sender, id, amount, tier, reward, unlockAt);
    }

    /// @notice Claim accrued USDC from every stake you have.
    function getReward() external nonReentrant {
        Position[] storage ps = _positions[msg.sender];
        uint256 total;
        for (uint256 i = 0; i < ps.length; i++) {
            uint256 c = _claimable(ps[i]);
            if (c > 0) {
                ps[i].claimed += uint128(c);
                total += c;
                emit RewardClaimed(msg.sender, i, c);
            }
        }
        require(total > 0, "Staking: nothing to claim");
        totalRewardDebt -= total;
        _safeTransfer(rewardToken, msg.sender, total);
    }

    /// @notice After the lock ends: get your sUSD back plus any unclaimed reward.
    function withdraw(uint256 id) external nonReentrant {
        Position storage p = _positions[msg.sender][id];
        require(!p.withdrawn, "Staking: already withdrawn");
        require(block.timestamp >= p.unlockAt, "Staking: still locked");
        p.withdrawn = true;

        uint256 rest = p.reward - p.claimed;
        if (rest > 0) {
            p.claimed = p.reward;
            totalRewardDebt -= rest;
            emit RewardClaimed(msg.sender, id, rest);
        }

        uint256 amount = p.amount;
        totalStaked -= amount;
        stakedOf[msg.sender] -= amount;

        _safeTransfer(stakingToken, msg.sender, amount);
        if (rest > 0) _safeTransfer(rewardToken, msg.sender, rest);
        emit Withdrawn(msg.sender, id, amount);
    }

    // -------------------------------------------------------------- Owner

    /// @notice Add USDC to the reward pool. Approve this contract first.
    ///         Anyone may fund; only the owner can withdraw unreserved USDC.
    function fundRewards(uint256 amount) external nonReentrant {
        require(amount > 0, "Staking: zero amount");
        uint256 before = IERC20(rewardToken).balanceOf(address(this));
        _safeTransferFrom(rewardToken, msg.sender, address(this), amount);
        require(IERC20(rewardToken).balanceOf(address(this)) - before == amount, "Staking: bad transfer");
        emit RewardsFunded(msg.sender, amount);
    }

    /// @notice Take back USDC that is NOT reserved for stakers.
    function withdrawUnreserved(address to, uint256 amount) external onlyOwner nonReentrant {
        require(to != address(0), "Staking: zero address");
        require(amount > 0 && amount <= availableRewards(), "Staking: exceeds unreserved");
        _safeTransfer(rewardToken, to, amount);
        emit UnreservedWithdrawn(to, amount);
    }

    /// @notice Stop or resume NEW stakes. Claims and withdrawals always work.
    function setStakingPaused(bool paused) external onlyOwner {
        stakingPaused = paused;
        emit StakingPaused(paused);
    }

    /// @notice Recover tokens sent here by mistake. Never sUSD or USDC.
    function recoverToken(address token, address to) external onlyOwner nonReentrant {
        require(token != stakingToken && token != rewardToken, "Staking: protected token");
        require(to != address(0), "Staking: zero address");
        uint256 amount = IERC20(token).balanceOf(address(this));
        _safeTransfer(token, to, amount);
        emit Recovered(token, to, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "Staking: not pending owner");
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    // ------------------------------------------------------------ Helpers

    function _claimable(Position storage p) private view returns (uint256) {
        if (p.withdrawn) return 0;
        uint256 end = block.timestamp < p.unlockAt ? block.timestamp : p.unlockAt;
        uint256 vested = (uint256(p.reward) * (end - p.startAt)) / (p.unlockAt - p.startAt);
        return vested > p.claimed ? vested - p.claimed : 0;
    }

    function _safeTransfer(address token, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "Staking: transfer failed");
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "Staking: transferFrom failed");
    }
}
