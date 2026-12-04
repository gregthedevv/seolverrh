// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {USDSolv} from "../contracts/USDSolv.sol";
import {SolvStaking} from "../contracts/SolvStaking.sol";
import {MockUSDC} from "./MockUSDC.sol";

contract SolvStakingTest is Test {
    MockUSDC usdc;
    USDSolv susd;
    SolvStaking staking;

    address owner = address(this);
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    uint256 constant YEAR = 365 days;

    function setUp() public {
        usdc = new MockUSDC();
        susd = new USDSolv(address(usdc));
        staking = new SolvStaking(address(susd), address(usdc));

        // Users get sUSD by depositing USDC.
        address[2] memory users = [alice, bob];
        for (uint256 i = 0; i < 2; i++) {
            usdc.mint(users[i], 10_000e6);
            vm.startPrank(users[i]);
            usdc.approve(address(susd), type(uint256).max);
            susd.deposit(10_000e6);
            susd.approve(address(staking), type(uint256).max);
            vm.stopPrank();
        }

        // Owner funds the reward pool.
        usdc.mint(owner, 1_000e6);
        usdc.approve(address(staking), type(uint256).max);
        staking.fundRewards(1_000e6);
    }

    function _stake(address who, uint256 amount, uint8 tier) internal returns (uint256 id) {
        vm.prank(who);
        id = staking.stake(amount, tier);
    }

    // ---------------------------------------------------------- tiers

    function test_tiers() public view {
        assertEq(staking.lockDuration(0), 30 days);
        assertEq(staking.lockDuration(1), 90 days);
        assertEq(staking.lockDuration(2), 180 days);
        assertEq(staking.lockDuration(3), 360 days);
        assertEq(staking.aprBps(0), 400);
        assertEq(staking.aprBps(1), 500);
        assertEq(staking.aprBps(2), 600);
        assertEq(staking.aprBps(3), 800);
    }

    function test_badTierReverts() public {
        vm.expectRevert("Staking: bad tier");
        staking.aprBps(4);
        vm.prank(alice);
        vm.expectRevert("Staking: bad tier");
        staking.stake(1e6, 4);
    }

    function test_quoteRewardMatchesFormula() public view {
        // 1,000 sUSD for 360 days at 8%  ->  78.904109 USDC
        assertEq(staking.quoteReward(1_000e6, 3), (1_000e6 * 800 * 360 days) / (10_000 * YEAR));
        assertEq(staking.quoteReward(1_000e6, 3), 78_904109);
        // 100 sUSD for 30 days at 4%  ->  0.328767 USDC
        assertEq(staking.quoteReward(100e6, 0), 328767);
    }

    // ---------------------------------------------------------- staking

    function test_stakeReservesFullReward() public {
        uint256 reward = staking.quoteReward(1_000e6, 3);
        uint256 id = _stake(alice, 1_000e6, 3);

        assertEq(id, 0);
        assertEq(staking.totalStaked(), 1_000e6);
        assertEq(staking.stakedOf(alice), 1_000e6);
        assertEq(staking.totalRewardDebt(), reward);
        assertEq(staking.availableRewards(), 1_000e6 - reward);
        assertEq(susd.balanceOf(address(staking)), 1_000e6);

        (uint256 amount, uint256 r, uint256 claimed, uint256 startAt, uint256 unlockAt, uint8 tier, bool withdrawn) =
            staking.positionOf(alice, 0);
        assertEq(amount, 1_000e6);
        assertEq(r, reward);
        assertEq(claimed, 0);
        assertEq(startAt, block.timestamp);
        assertEq(unlockAt, block.timestamp + 360 days);
        assertEq(tier, 3);
        assertFalse(withdrawn);
    }

    function test_stakeRejectedWhenPoolTooLow() public {
        // Leave only 50 USDC free; 1,000 sUSD for 360 days needs ~78.90 USDC.
        vm.prank(owner);
        staking.withdrawUnreserved(owner, 950e6);
        vm.prank(alice);
        vm.expectRevert("Staking: reward pool too low");
        staking.stake(1_000e6, 3);
    }

    function test_poolCannotBeOvercommitted() public {
        // Fill the pool with stakes until nothing is left.
        _stake(alice, 10_000e6, 3); // ~789.04 USDC reserved
        _stake(bob, 2_600e6, 3); // ~205.15 USDC reserved
        uint256 left = staking.availableRewards();
        assertLt(left, 20e6);
        vm.prank(bob);
        vm.expectRevert("Staking: reward pool too low");
        staking.stake(1_000e6, 3);
        assertLe(staking.totalRewardDebt(), usdc.balanceOf(address(staking)));
    }

    function test_zeroAndDustStakesRevert() public {
        vm.startPrank(alice);
        vm.expectRevert("Staking: zero amount");
        staking.stake(0, 0);
        vm.expectRevert("Staking: amount too small");
        staking.stake(1, 0); // reward rounds to zero
        vm.stopPrank();
    }

    function test_rewardsAccrueLinearly() public {
        uint256 reward = staking.quoteReward(1_000e6, 3);
        _stake(alice, 1_000e6, 3);

        assertEq(staking.earned(alice), 0);
        vm.warp(block.timestamp + 90 days);
        assertApproxEqAbs(staking.earned(alice), reward / 4, 1);
        vm.warp(block.timestamp + 270 days);
        assertEq(staking.earned(alice), reward);
        // Nothing more after the lock ends.
        vm.warp(block.timestamp + 100 days);
        assertEq(staking.earned(alice), reward);
    }

    function test_claimAnyTime() public {
        uint256 reward = staking.quoteReward(1_000e6, 3);
        _stake(alice, 1_000e6, 3);
        uint256 before = usdc.balanceOf(alice);

        vm.warp(block.timestamp + 180 days);
        vm.prank(alice);
        staking.getReward();
        uint256 got = usdc.balanceOf(alice) - before;
        assertApproxEqAbs(got, reward / 2, 1);
        assertEq(staking.earned(alice), 0);
        assertEq(staking.totalRewardDebt(), reward - got);

        vm.prank(alice);
        vm.expectRevert("Staking: nothing to claim");
        staking.getReward();
    }

    function test_withdrawLockedReverts() public {
        _stake(alice, 100e6, 0);
        vm.warp(block.timestamp + 30 days - 1);
        vm.prank(alice);
        vm.expectRevert("Staking: still locked");
        staking.withdraw(0);
    }

    function test_withdrawAfterUnlockPaysPrincipalAndRest() public {
        uint256 reward = staking.quoteReward(500e6, 1);
        _stake(alice, 500e6, 1);
        uint256 susdBefore = susd.balanceOf(alice);
        uint256 usdcBefore = usdc.balanceOf(alice);

        vm.warp(block.timestamp + 45 days);
        vm.prank(alice);
        staking.getReward();

        vm.warp(block.timestamp + 45 days);
        vm.prank(alice);
        staking.withdraw(0);

        assertEq(susd.balanceOf(alice), susdBefore + 500e6);
        assertEq(usdc.balanceOf(alice), usdcBefore + reward);
        assertEq(staking.totalStaked(), 0);
        assertEq(staking.totalRewardDebt(), 0);
        assertEq(staking.earned(alice), 0);

        vm.prank(alice);
        vm.expectRevert("Staking: already withdrawn");
        staking.withdraw(0);
    }

    function test_multiplePositions() public {
        _stake(alice, 100e6, 0);
        _stake(alice, 200e6, 2);
        assertEq(staking.positionCount(alice), 2);
        assertEq(staking.stakedOf(alice), 300e6);

        vm.warp(block.timestamp + 30 days);
        // First position fully earned, second partly.
        uint256 expected = staking.quoteReward(100e6, 0) + staking.quoteReward(200e6, 2) / 6;
        assertApproxEqAbs(staking.earned(alice), expected, 2);

        vm.prank(alice);
        staking.withdraw(0);
        vm.prank(alice);
        vm.expectRevert("Staking: still locked");
        staking.withdraw(1);
    }

    function test_cannotWithdrawOthersPosition() public {
        _stake(alice, 100e6, 0);
        vm.warp(block.timestamp + 31 days);
        vm.prank(bob);
        vm.expectRevert(); // bob has no position 0
        staking.withdraw(0);
    }

    // ---------------------------------------------------------- owner

    function test_pauseBlocksNewStakesOnly() public {
        _stake(alice, 100e6, 0);
        staking.setStakingPaused(true);

        vm.prank(bob);
        vm.expectRevert("Staking: new stakes paused");
        staking.stake(100e6, 0);

        vm.warp(block.timestamp + 30 days);
        vm.startPrank(alice);
        staking.getReward();
        staking.withdraw(0);
        vm.stopPrank();
    }

    function test_onlyOwnerAdmin() public {
        vm.startPrank(alice);
        vm.expectRevert("Staking: caller is not owner");
        staking.setStakingPaused(true);
        vm.expectRevert("Staking: caller is not owner");
        staking.withdrawUnreserved(alice, 1);
        vm.stopPrank();
    }

    function test_withdrawUnreservedCannotTouchReservedRewards() public {
        uint256 reward = staking.quoteReward(1_000e6, 3);
        _stake(alice, 1_000e6, 3);
        uint256 free = 1_000e6 - reward;
        assertEq(staking.availableRewards(), free);

        vm.expectRevert("Staking: exceeds unreserved");
        staking.withdrawUnreserved(owner, free + 1);

        staking.withdrawUnreserved(owner, free);
        assertEq(staking.availableRewards(), 0);

        // Alice still gets every cent of her reward.
        vm.warp(block.timestamp + 360 days);
        uint256 before = usdc.balanceOf(alice);
        vm.prank(alice);
        staking.withdraw(0);
        assertEq(usdc.balanceOf(alice) - before, reward);
    }

    function test_recoverProtectedTokensReverts() public {
        vm.expectRevert("Staking: protected token");
        staking.recoverToken(address(susd), owner);
        vm.expectRevert("Staking: protected token");
        staking.recoverToken(address(usdc), owner);
    }

    function test_anyoneCanFund() public {
        usdc.mint(bob, 50e6);
        vm.startPrank(bob);
        usdc.approve(address(staking), 50e6);
        staking.fundRewards(50e6);
        vm.stopPrank();
        assertEq(staking.availableRewards(), 1_050e6);
    }

    function test_ownershipTwoStep() public {
        staking.transferOwnership(alice);
        vm.prank(alice);
        staking.acceptOwnership();
        assertEq(staking.owner(), alice);
        vm.expectRevert("Staking: caller is not owner");
        staking.setStakingPaused(true);
    }

    // ---------------------------------------------------------- fuzz

    /// The contract always holds enough USDC for every promised reward,
    /// and every staker can get exactly their principal + reward back.
    function testFuzz_solvencyAndPayout(uint64 a, uint64 b, uint8 ta, uint8 tb, uint32 t1) public {
        uint8 tierA = uint8(bound(ta, 0, 3));
        uint8 tierB = uint8(bound(tb, 0, 3));
        uint256 amtA = bound(a, 10e6, 2_000e6);
        uint256 amtB = bound(b, 10e6, 2_000e6);

        uint256 rewardA = staking.quoteReward(amtA, tierA);
        vm.assume(rewardA > 0 && rewardA <= staking.availableRewards());
        _stake(alice, amtA, tierA);

        uint256 rewardB = staking.quoteReward(amtB, tierB);
        vm.assume(rewardB > 0 && rewardB <= staking.availableRewards());
        _stake(bob, amtB, tierB);

        assertGe(usdc.balanceOf(address(staking)), staking.totalRewardDebt());

        // Partial claim somewhere in the middle.
        vm.warp(block.timestamp + bound(t1, 0, 400 days));
        if (staking.earned(alice) > 0) {
            vm.prank(alice);
            staking.getReward();
        }
        assertGe(usdc.balanceOf(address(staking)), staking.totalRewardDebt());

        // Everyone exits after the longest lock.
        vm.warp(block.timestamp + 361 days);
        vm.prank(alice);
        staking.withdraw(0);
        vm.prank(bob);
        staking.withdraw(0);

        assertEq(staking.totalRewardDebt(), 0);
        assertEq(staking.totalStaked(), 0);
        assertEq(susd.balanceOf(alice), 10_000e6);
        assertEq(susd.balanceOf(bob), 10_000e6);
        assertEq(usdc.balanceOf(alice), rewardA);
        assertEq(usdc.balanceOf(bob), rewardB);
        assertEq(usdc.balanceOf(address(staking)), 1_000e6 - rewardA - rewardB);
    }
}
