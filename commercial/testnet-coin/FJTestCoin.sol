// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Capped} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";

/// @notice Education-only proof-of-work ERC20 prototype. Never a real-value asset.
/// @dev Local chain 31337 and Sepolia 11155111 only. No owner, premint, burn,
///      upgrade, payable methods, withdrawal, settlement, or liquidity integration.
contract FJTestCoin is ERC20Capped {
    uint256 public constant MAX_SUPPLY = 100 ether;
    uint256 public constant REWARD = 5 ether;
    uint256 public constant EPOCH_BLOCKS = 64;
    uint256 public constant DIFFICULTY_BITS = 10;
    uint256 public constant TARGET = type(uint256).max >> DIFFICULTY_BITS;
    bytes32 public constant DOMAIN = keccak256("FJ_TEST_COIN_MINING_V1");

    bytes32 private immutable initialSeed;
    mapping(bytes32 => bool) public usedProof;

    error UnsupportedChain(uint256 chainId);
    error StaleEpoch(uint256 submitted, uint256 current);
    error MissingSeed();
    error InvalidMiner();
    error InvalidProof(bytes32 proof);
    error ReplayedProof(bytes32 proof);
    error SupplyExhausted();

    event Mined(address indexed miner, uint256 indexed epoch, bytes32 indexed proof, uint256 nonce, uint256 reward);

    constructor() ERC20("FJ Test Coin - No Value", "FJTEST") ERC20Capped(MAX_SUPPLY) {
        _requireTestChain();
        initialSeed = blockhash(block.number - 1);
        if (initialSeed == bytes32(0)) revert MissingSeed();
    }

    function _requireTestChain() private view {
        if (block.chainid != 31337 && block.chainid != 11155111) revert UnsupportedChain(block.chainid);
    }

    /// @dev The prior epoch's last block hash anchors the challenge.
    ///      A 64-block epoch keeps blockhash within its 256-block availability window.
    ///      In epoch zero the seed is the deployment parent, not future data.
    function currentChallenge() public view returns (uint256 epoch, bytes32 seed) {
        _requireTestChain();
        epoch = block.number / EPOCH_BLOCKS;
        seed = epoch == 0 ? initialSeed : blockhash(epoch * EPOCH_BLOCKS - 1);
        if (seed == bytes32(0)) revert MissingSeed();
    }

    /// @notice Recompute a proof for a miner and current challenge; no transaction required.
    function proofFor(address miner, uint256 epoch, uint256 nonce) public view returns (bytes32) {
        if (miner == address(0)) revert InvalidMiner();
        (uint256 current, bytes32 seed) = currentChallenge();
        if (epoch != current) revert StaleEpoch(epoch, current);
        return sha256(abi.encode(DOMAIN, block.chainid, address(this), miner, epoch, seed, nonce));
    }

    /// @notice One valid, previously unused nonce awards five non-monetary test tokens.
    /// @dev Any copier must recompute for their own address; only msg.sender gets credit.
    function mine(uint256 epoch, uint256 nonce) external {
        _requireTestChain();
        if (totalSupply() + REWARD > cap()) revert SupplyExhausted();
        bytes32 proof = proofFor(msg.sender, epoch, nonce);
        if (uint256(proof) > TARGET) revert InvalidProof(proof);
        if (usedProof[proof]) revert ReplayedProof(proof);
        usedProof[proof] = true;
        _mint(msg.sender, REWARD);
        emit Mined(msg.sender, epoch, proof, nonce, REWARD);
    }

    /// @dev Defense in depth if an existing test chain changes chain ID.
    function _update(address from, address to, uint256 value) internal override {
        _requireTestChain();
        super._update(from, to, value);
    }
}
