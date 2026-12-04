// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title USD Solv (sUSD) — USDG-backed 1:1 vault token on Robinhood Chain
 * @notice Deposit USDG on Robinhood Chain and receive sUSD 1:1. Redeem sUSD at any
 *         time to get the same amount of USDC back.
 *
 *         Trust model (kept deliberately small):
 *         - There is NO owner mint. sUSD is only created by depositing USDC.
 *         - The owner can NEVER move users' USDC. The only USDC the owner can
 *           sweep is surplus above totalSupply (e.g. USDC sent here by mistake).
 *         - The owner can pause NEW deposits. Redemptions can never be paused.
 *         - Invariant: USDC.balanceOf(this) >= totalSupply at all times.
 *
 *         This contract earns no yield. Get an independent audit before holding
 *         meaningful value in it.
 */

interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function decimals() external view returns (uint8);
}

contract USDSolv {
    // ---------------------------------------------------------------- ERC-20

    string public constant name = "USD Solv";
    string public constant symbol = "sUSD";
    uint8 public immutable decimals;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // ----------------------------------------------------------------- Vault

    /// @notice The collateral token (USDG on Robinhood Chain).
    address public immutable asset;

    address public owner;
    address public pendingOwner;
    bool public depositsPaused;

    event Deposited(address indexed sender, address indexed receiver, uint256 amount);
    event Redeemed(address indexed sender, address indexed receiver, uint256 amount);
    event DepositsPaused(bool paused);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event Swept(address indexed token, address indexed to, uint256 amount);

    uint256 private _locked = 1;

    modifier nonReentrant() {
        require(_locked == 1, "USDSolv: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "USDSolv: caller is not owner");
        _;
    }

    /// @param usdc Address of USDG on Robinhood Chain mainnet:
    ///        0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65
    constructor(address usdc) {
        require(usdc != address(0) && usdc.code.length > 0, "USDSolv: bad asset");
        asset = usdc;
        decimals = IERC20Minimal(usdc).decimals();
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // --------------------------------------------------------- ERC-20 logic

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        require(spender != address(0), "USDSolv: zero spender");
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= value, "USDSolv: insufficient allowance");
            allowance[from][msg.sender] = allowed - value;
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) internal {
        require(to != address(0) && to != address(this), "USDSolv: bad recipient");
        uint256 bal = balanceOf[from];
        require(bal >= value, "USDSolv: insufficient balance");
        balanceOf[from] = bal - value;
        balanceOf[to] += value;
        emit Transfer(from, to, value);
    }

    // ---------------------------------------------------------- Vault logic

    /// @notice Total USDC held as collateral.
    function totalAssets() public view returns (uint256) {
        return IERC20Minimal(asset).balanceOf(address(this));
    }

    /// @notice Deposit `amount` USDC (approve this contract first) and mint
    ///         the same amount of sUSD to the caller.
    function deposit(uint256 amount) external returns (uint256) {
        return depositTo(amount, msg.sender);
    }

    function depositTo(uint256 amount, address receiver) public nonReentrant returns (uint256) {
        require(!depositsPaused, "USDSolv: deposits paused");
        require(amount > 0, "USDSolv: zero amount");
        require(receiver != address(0) && receiver != address(this), "USDSolv: bad receiver");

        uint256 before = totalAssets();
        _safeTransferFrom(asset, msg.sender, address(this), amount);
        uint256 received = totalAssets() - before;
        require(received == amount, "USDSolv: unexpected amount received");

        totalSupply += amount;
        balanceOf[receiver] += amount;
        emit Transfer(address(0), receiver, amount);
        emit Deposited(msg.sender, receiver, amount);
        return amount;
    }

    /// @notice Burn `amount` sUSD and receive the same amount of USDC.
    ///         Never pausable.
    function redeem(uint256 amount) external returns (uint256) {
        return redeemTo(amount, msg.sender);
    }

    function redeemTo(uint256 amount, address receiver) public nonReentrant returns (uint256) {
        require(amount > 0, "USDSolv: zero amount");
        require(receiver != address(0), "USDSolv: bad receiver");
        uint256 bal = balanceOf[msg.sender];
        require(bal >= amount, "USDSolv: insufficient balance");

        balanceOf[msg.sender] = bal - amount;
        totalSupply -= amount;
        emit Transfer(msg.sender, address(0), amount);

        _safeTransfer(asset, receiver, amount);
        emit Redeemed(msg.sender, receiver, amount);
        return amount;
    }

    // ---------------------------------------------------------------- Admin

    function setDepositsPaused(bool paused) external onlyOwner {
        depositsPaused = paused;
        emit DepositsPaused(paused);
    }

    /// @notice Recover tokens sent here by mistake. For USDC, only the surplus
    ///         above totalSupply can ever be swept, so backing stays 1:1.
    function sweep(address token, address to) external onlyOwner nonReentrant {
        require(to != address(0), "USDSolv: zero address");
        uint256 bal = IERC20Minimal(token).balanceOf(address(this));
        uint256 amount = token == asset ? bal - totalSupply : bal;
        require(amount > 0, "USDSolv: nothing to sweep");
        _safeTransfer(token, to, amount);
        emit Swept(token, to, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "USDSolv: not pending owner");
        emit OwnershipTransferred(owner, msg.sender);
        owner = msg.sender;
        pendingOwner = address(0);
    }

    /// @notice Give up ownership for good. Deposits can then never be paused
    ///         and surplus can never be swept.
    function renounceOwnership() external onlyOwner {
        emit OwnershipTransferred(owner, address(0));
        owner = address(0);
        pendingOwner = address(0);
    }

    // -------------------------------------------------------------- Helpers

    function _safeTransfer(address token, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(0xa9059cbb, to, amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDSolv: transfer failed");
    }

    function _safeTransferFrom(address token, address from, address to, uint256 amount) private {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(0x23b872dd, from, to, amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDSolv: transferFrom failed");
    }
}
