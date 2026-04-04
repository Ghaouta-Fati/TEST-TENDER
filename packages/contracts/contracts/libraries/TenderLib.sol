// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title TenderLib
/// @notice Shared types and pure/public helpers for the TenderLedger protocol.
///
/// @dev  Internal helpers (computations, validation) stay `internal` so they
///       are inlined by the compiler with zero call overhead.
///       JSON-builder helpers are `public` so the library is deployed once and
///       every TenderInstance reaches them through DELEGATECALL, keeping each
///       clone's bytecode smaller.
library TenderLib {

    // ─────────────────────────────────────────────
    //  ENUMS
    // ─────────────────────────────────────────────

    enum TenderStatus {
        DRAFT,
        OPEN,
        CLOSED,
        REVEAL_PHASE,
        EVALUATING,
        AWARDED,
        CANCELLED
    }

    enum BidStatus {
        COMMITTED,
        REVEALED,
        INVALID,
        WITHDRAWN
    }

    enum DepositStatus {
        LOCKED,
        REFUNDED,
        TRANSFERRED,
        SLASHED
    }

    // ─────────────────────────────────────────────
    //  STRUCTS
    // ─────────────────────────────────────────────

    struct TenderMetadata {
        string  title;
        string  ownerName;
        string  country;
        string  city;
        string  description;
        string  ipfsCid;
        uint256 deadlineBid;
        uint256 deadlineReveal;
    }

    struct TenderCriteria {
        uint256 maxBudget;
        uint256 minExperienceYears;
        uint256 requiredProjects;
        uint256 technicalScoreWeight;
        uint256 financialScoreWeight;
        uint256 deliveryTimeWeight;
        uint256 maxDeliveryDays;
    }

    struct BidderProfile {
        string  companyName;
        string  registrationNumber;
        string  country;
        uint256 experienceYears;
        uint256 completedProjects;
        bool    registered;
    }

    struct Bid {
        bytes32   commitment;
        uint256   revealedValue;
        bytes32   nonce;
        BidStatus status;
        uint256   committedAt;
        uint256   revealedAt;
        uint256   escrowAmount;
        uint256   technicalScore;
        uint256   deliveryDays;
        uint256   finalScore;
        uint256   rank;
    }

    struct RankingEntry {
        address bidder;
        uint256 finalScore;
        uint256 bidValue;
        uint256 rank;
    }

    struct AuditEvent {
        string  eventType;
        string  details;
        uint256 timestamp;
    }

    // ─────────────────────────────────────────────
    //  INTERNAL PURE HELPERS
    //  (inlined into every calling contract — zero call overhead)
    // ─────────────────────────────────────────────

    function buildCommitment(
        uint256 value,
        bytes32 nonce,
        address bidder
    ) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked(value, nonce, bidder));
    }

    function normaliseInverse(
        uint256 value,
        uint256 maxVal
    ) internal pure returns (uint256 score) {
        if (maxVal == 0 || value >= maxVal) return 0;
        score = ((maxVal - value) * 100) / maxVal;
    }

    function validateWeights(TenderCriteria memory c) internal pure returns (bool) {
        return (c.technicalScoreWeight + c.financialScoreWeight + c.deliveryTimeWeight) == 100;
    }

    function computeFinalScore(
        uint256 technicalScore,
        uint256 financialScore,
        uint256 deliveryScore,
        TenderCriteria memory c
    ) internal pure returns (uint256) {
        return (
            technicalScore * c.technicalScoreWeight +
            financialScore * c.financialScoreWeight +
            deliveryScore  * c.deliveryTimeWeight
        ) / 100;
    }

    // ─────────────────────────────────────────────
    //  INTERNAL STRING HELPERS
    // ─────────────────────────────────────────────

    function uintToStr(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 temp  = v;
        uint256 digits;
        while (temp != 0) { digits++; temp /= 10; }
        bytes memory buf = new bytes(digits);
        while (v != 0) {
            digits -= 1;
            buf[digits] = bytes1(uint8(48 + uint256(v % 10)));
            v /= 10;
        }
        return string(buf);
    }

    function addrToStr(address a) internal pure returns (string memory) {
        bytes memory data     = abi.encodePacked(a);
        bytes memory hexChars = "0123456789abcdef";
        bytes memory str      = new bytes(2 + data.length * 2);
        str[0] = "0"; str[1] = "x";
        for (uint256 i = 0; i < data.length; i++) {
            str[2 + i * 2]     = hexChars[uint8(data[i] >> 4)];
            str[3 + i * 2]     = hexChars[uint8(data[i] & 0x0f)];
        }
        return string(str);
    }

    // ─────────────────────────────────────────────
    //  PUBLIC JSON BUILDERS
    //  Declared `public` so the library is deployed as a separate contract.
    //  TenderInstance reaches these via DELEGATECALL, reducing clone bytecode.
    // ─────────────────────────────────────────────

    function buildBidsJson(
        address[]  memory bidders,
        Bid[]      memory bids
    ) public pure returns (string memory out) {
        out = "[";
        for (uint256 i = 0; i < bidders.length; i++) {
            Bid memory bid = bids[i];
            if (i > 0) out = string(abi.encodePacked(out, ","));
            out = string(abi.encodePacked(
                out,
                '{"bidder":"',    addrToStr(bidders[i]),
                '","status":',    uintToStr(uint256(bid.status)),
                ',"value":',      uintToStr(bid.revealedValue),
                ',"escrow":',     uintToStr(bid.escrowAmount),
                ',"techScore":',  uintToStr(bid.technicalScore),
                ',"delivDays":', uintToStr(bid.deliveryDays),
                ',"finalScore":', uintToStr(bid.finalScore),
                ',"rank":',       uintToStr(bid.rank),
                '}'
            ));
        }
        out = string(abi.encodePacked(out, "]"));
    }

    function buildRankingJson(
        RankingEntry[] memory ranking
    ) public pure returns (string memory out) {
        out = "[";
        for (uint256 i = 0; i < ranking.length; i++) {
            RankingEntry memory r = ranking[i];
            if (i > 0) out = string(abi.encodePacked(out, ","));
            out = string(abi.encodePacked(
                out,
                '{"rank":',    uintToStr(r.rank),
                ',"bidder":"', addrToStr(r.bidder),
                '","score":',  uintToStr(r.finalScore),
                ',"value":',   uintToStr(r.bidValue),
                '}'
            ));
        }
        out = string(abi.encodePacked(out, "]"));
    }

    function buildAuditJson(
        AuditEvent[] memory log_
    ) public pure returns (string memory out) {
        out = "[";
        for (uint256 i = 0; i < log_.length; i++) {
            AuditEvent memory e = log_[i];
            if (i > 0) out = string(abi.encodePacked(out, ","));
            out = string(abi.encodePacked(
                out,
                '{"event":"',   e.eventType,
                '","details":"', e.details,
                '","ts":',       uintToStr(e.timestamp),
                '}'
            ));
        }
        out = string(abi.encodePacked(out, "]"));
    }
}
