// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {USDSolv} from "../contracts/USDSolv.sol";
import {MockUSDC, FeeToken} from "./MockUSDC.sol";

contract USDSolvTest is Test {
    MockUSDC usdc;
    USDSolv vault;

    address owner = address(this);
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    function setUp() public {
        usdc = new MockUSDC();
        vault = new USDSolv(address(usdc));
        usdc.mint(alice, 1_000e6);
        usdc.mint(bob, 1_000e6);
        vm.prank(alice);
        usdc.approve(address(vault), type(uint256).max);
        vm.prank(bob);
        usdc.approve(address(vault), type(uint256).max);
    }

    function _deposit(address who, uint256 amount) internal {
        vm.prank(who);
        vault.deposit(amount);
    }

    // ---------------------------------------------------------- basics

    function test_metadata() public view {
        assertEq(vault.name(), "USD Solv");
        assertEq(vault.symbol(), "sUSD");
        assertEq(vault.decimals(), 6);
        assertEq(vault.asset(), address(usdc));
        assertEq(vault.owner(), owner);
    }

    function test_constructorRejectsNonContract() public {
        vm.expectRevert("USDSolv: bad asset");
        new USDSolv(address(0xBEEF));
    }

    function test_depositMintsOneToOne() public {
        _deposit(alice, 250e6);
        assertEq(vault.balanceOf(alice), 250e6);
        assertEq(vault.totalSupply(), 250e6);
        assertEq(usdc.balanceOf(address(vault)), 250e6);
        assertEq(usdc.balanceOf(alice), 750e6);
        assertEq(vault.totalAssets(), 250e6);
    }

    function test_depositToOtherReceiver() public {
        vm.prank(alice);
        vault.depositTo(100e6, bob);
        assertEq(vault.balanceOf(bob), 100e6);
        assertEq(vault.balanceOf(alice), 0);
        assertEq(usdc.balanceOf(alice), 900e6);
    }

    function test_depositZeroReverts() public {
        vm.prank(alice);
        vm.expectRevert("USDSolv: zero amount");
        vault.deposit(0);
    }

    function test_depositToVaultReverts() public {
        vm.prank(alice);
        vm.expectRevert("USDSolv: bad receiver");
        vault.depositTo(1e6, address(vault));
    }

    function test_depositWithoutApprovalReverts() public {
        address carol = makeAddr("carol");
        usdc.mint(carol, 10e6);
        vm.prank(carol);
        vm.expectRevert();
        vault.deposit(10e6);
    }

    function test_redeemReturnsUsdc() public {
        _deposit(alice, 300e6);
        vm.prank(alice);
        vault.redeem(120e6);
        assertEq(vault.balanceOf(alice), 180e6);
        assertEq(vault.totalSupply(), 180e6);
        assertEq(usdc.balanceOf(alice), 820e6);
        assertEq(usdc.balanceOf(address(vault)), 180e6);
    }

    function test_redeemToOtherReceiver() public {
        _deposit(alice, 50e6);
        vm.prank(alice);
        vault.redeemTo(50e6, bob);
        assertEq(usdc.balanceOf(bob), 1_050e6);
        assertEq(vault.totalSupply(), 0);
    }

    function test_redeemMoreThanBalanceReverts() public {
        _deposit(alice, 10e6);
        vm.prank(alice);
        vm.expectRevert("USDSolv: insufficient balance");
        vault.redeem(11e6);
    }

    // ---------------------------------------------------------- ERC-20

    function test_transfer() public {
        _deposit(alice, 100e6);
        vm.prank(alice);
        vault.transfer(bob, 40e6);
        assertEq(vault.balanceOf(alice), 60e6);
        assertEq(vault.balanceOf(bob), 40e6);
    }

    function test_transferToVaultOrZeroReverts() public {
        _deposit(alice, 100e6);
        vm.startPrank(alice);
        vm.expectRevert("USDSolv: bad recipient");
        vault.transfer(address(vault), 1e6);
        vm.expectRevert("USDSolv: bad recipient");
        vault.transfer(address(0), 1e6);
        vm.stopPrank();
    }

    function test_transferFromUsesAllowance() public {
        _deposit(alice, 100e6);
        vm.prank(alice);
        vault.approve(bob, 30e6);
        vm.prank(bob);
        vault.transferFrom(alice, bob, 30e6);
        assertEq(vault.balanceOf(bob), 30e6);
        assertEq(vault.allowance(alice, bob), 0);
        vm.prank(bob);
        vm.expectRevert("USDSolv: insufficient allowance");
        vault.transferFrom(alice, bob, 1);
    }

    function test_infiniteAllowanceNotDecreased() public {
        _deposit(alice, 100e6);
        vm.prank(alice);
        vault.approve(bob, type(uint256).max);
        vm.prank(bob);
        vault.transferFrom(alice, bob, 10e6);
        assertEq(vault.allowance(alice, bob), type(uint256).max);
    }

    // ---------------------------------------------------------- admin

    function test_pauseBlocksDepositsNotRedemptions() public {
        _deposit(alice, 100e6);
        vault.setDepositsPaused(true);

        vm.prank(bob);
        vm.expectRevert("USDSolv: deposits paused");
        vault.deposit(1e6);

        vm.prank(alice);
        vault.redeem(100e6);
        assertEq(usdc.balanceOf(alice), 1_000e6);

        vault.setDepositsPaused(false);
        _deposit(bob, 1e6);
        assertEq(vault.balanceOf(bob), 1e6);
    }

    function test_onlyOwnerCanPause() public {
        vm.prank(alice);
        vm.expectRevert("USDSolv: caller is not owner");
        vault.setDepositsPaused(true);
    }

    function test_sweepOnlySurplusUsdc() public {
        _deposit(alice, 100e6);
        // Nothing to sweep while fully backed.
        vm.expectRevert("USDSolv: nothing to sweep");
        vault.sweep(address(usdc), owner);

        // Someone sends USDC directly: only that surplus can leave.
        usdc.mint(address(vault), 7e6);
        vault.sweep(address(usdc), bob);
        assertEq(usdc.balanceOf(bob), 1_007e6);
        assertEq(usdc.balanceOf(address(vault)), 100e6);
        assertEq(vault.totalSupply(), 100e6);
    }

    function test_sweepOtherToken() public {
        MockUSDC other = new MockUSDC();
        other.mint(address(vault), 5e6);
        vault.sweep(address(other), bob);
        assertEq(other.balanceOf(bob), 5e6);
    }

    function test_ownershipTwoStep() public {
        vault.transferOwnership(alice);
        assertEq(vault.owner(), owner);
        assertEq(vault.pendingOwner(), alice);

        vm.prank(bob);
        vm.expectRevert("USDSolv: not pending owner");
        vault.acceptOwnership();

        vm.prank(alice);
        vault.acceptOwnership();
        assertEq(vault.owner(), alice);
        assertEq(vault.pendingOwner(), address(0));

        vm.expectRevert("USDSolv: caller is not owner");
        vault.setDepositsPaused(true);
    }

    function test_renounceOwnership() public {
        vault.renounceOwnership();
        assertEq(vault.owner(), address(0));
        vm.expectRevert("USDSolv: caller is not owner");
        vault.setDepositsPaused(true);
        // Users are unaffected.
        _deposit(alice, 1e6);
        vm.prank(alice);
        vault.redeem(1e6);
    }

    function test_feeOnTransferAssetRejected() public {
        FeeToken fee = new FeeToken();
        USDSolv v = new USDSolv(address(fee));
        fee.mint(alice, 100e6);
        vm.startPrank(alice);
        fee.approve(address(v), type(uint256).max);
        vm.expectRevert("USDSolv: unexpected amount received");
        v.deposit(100e6);
        vm.stopPrank();
    }

    // ---------------------------------------------------------- fuzz

    function testFuzz_depositRedeemKeepsFullBacking(uint96 a, uint96 b, uint96 r) public {
        uint256 da = bound(a, 1, 1_000e6);
        uint256 db = bound(b, 1, 1_000e6);
        _deposit(alice, da);
        _deposit(bob, db);
        uint256 rr = bound(r, 0, da);
        if (rr > 0) {
            vm.prank(alice);
            vault.redeem(rr);
        }
        assertEq(vault.totalSupply(), da + db - rr);
        assertGe(usdc.balanceOf(address(vault)), vault.totalSupply());
        assertEq(usdc.balanceOf(alice) + usdc.balanceOf(bob) + usdc.balanceOf(address(vault)), 2_000e6);
    }
}
