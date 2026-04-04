// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../libraries/TenderLib.sol";

/// @title ITenderInstance
/// @notice External interface for TenderInstance contracts.
///         Consumed by TenderFactory, the NestJS backend, and Next.js frontend.
interface ITenderInstance {

    // ─────────────────────────────────────────────
    //  LIFECYCLE
    // ─────────────────────────────────────────────

    /// @notice Advance the tender from DRAFT to OPEN, beginning the commit window.
    function openTender() external;

    /// @notice Close the commit window and start the reveal phase.
    function closeTender() external;

    /// @notice End the reveal phase and trigger automatic evaluation.
    function startEvaluation() external;

    /// @notice Cancel the tender and unlock all escrow deposits.
    function cancelTender() external;

    // ─────────────────────────────────────────────
    //  BIDDING
    // ─────────────────────────────────────────────

    /// @notice Register a bidder's profile prior to committing.
    /// @param  profile  KYC-verified bidder data
    function registerBidder(TenderLib.BidderProfile calldata profile) external;

    /// @notice Submit a sealed bid commitment.
    /// @param  commitment  keccak256(abi.encodePacked(value, nonce, msg.sender))
    function submitCommit(bytes32 commitment) external payable;

    /// @notice Reveal a previously committed bid during the reveal phase.
    /// @param  value          Plain-text bid value (must match commitment)
    /// @param  nonce          Plain-text nonce (must match commitment)
    /// @param  technicalScore Self-assessed technical quality score (0-100)
    /// @param  deliveryDays   Proposed delivery duration in days
    function revealBid(
        uint256 value,
        bytes32 nonce,
        uint256 technicalScore,
        uint256 deliveryDays
    ) external;

    /// @notice Withdraw a commitment before the bid deadline.
    function withdrawBid() external;

    // ─────────────────────────────────────────────
    //  GETTERS
    // ─────────────────────────────────────────────

    /// @notice Full tender metadata and status snapshot.
    function getTenderDetails() external view returns (
        TenderLib.TenderMetadata memory metadata,
        TenderLib.TenderCriteria  memory criteria,
        TenderLib.TenderStatus           status,
        address                          owner,
        uint256                          bidCount
    );

    /// @notice Retrieve all submitted bids along with their bidder addresses.
    function getAllBids() external view returns (
        address[]          memory bidders,
        TenderLib.Bid[]    memory bids
    );

    /// @notice Retrieve the winning bidder and their bid details.
    function getWinner() external view returns (
        address          winner,
        TenderLib.Bid    memory winningBid,
        uint256          winningNFTId
    );

    /// @notice Full ranking after evaluation.
    function getRanking() external view returns (TenderLib.RankingEntry[] memory);

    /// @notice Full audit event log stored on-chain.
    function getAuditLog() external view returns (TenderLib.AuditEvent[] memory);

    /// @notice JSON-like string consumed by the NestJS backend for DB persistence.
    function reviewLog() external view returns (string memory);
}
