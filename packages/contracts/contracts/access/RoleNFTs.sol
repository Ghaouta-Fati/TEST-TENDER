// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./BaseRoleNFT.sol";

// ═══════════════════════════════════════════════════════════════════════════
//  GovNFT  —  Governance / Protocol-level authority
// ═══════════════════════════════════════════════════════════════════════════

/// @title GovNFT
/// @notice Soulbound NFT that grants governance authority over the TenderLedger
///         protocol (e.g. deploying factories, upgrading contracts, setting
///         platform-level parameters).
/// @dev    Inherits BaseRoleNFT.  One token per address.  Non-transferable.
contract GovNFT is BaseRoleNFT {
    constructor() BaseRoleNFT("TenderLedger Gov Token", "TL-GOV") {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  AdminNFT  —  Tender administrator role
// ═══════════════════════════════════════════════════════════════════════════

/// @title AdminNFT
/// @notice Soulbound NFT that grants tender-creation and lifecycle-management
///         privileges inside TenderFactory / TenderInstance contracts.
///         Holders may create tenders, advance tender status, and select winners.
/// @dev    Inherits BaseRoleNFT.  One token per address.  Non-transferable.
contract AdminNFT is BaseRoleNFT {
    constructor() BaseRoleNFT("TenderLedger Admin Token", "TL-ADMIN") {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  AuditorNFT  —  Read-only auditor role
// ═══════════════════════════════════════════════════════════════════════════

/// @title AuditorNFT
/// @notice Soulbound NFT that grants read-only audit access to tender data,
///         rankings, and on-chain logs.  Auditors cannot modify any state.
/// @dev    Inherits BaseRoleNFT.  One token per address.  Non-transferable.
contract AuditorNFT is BaseRoleNFT {
    constructor() BaseRoleNFT("TenderLedger Auditor Token", "TL-AUD") {}
}

// ═══════════════════════════════════════════════════════════════════════════
//  BidderNFT  —  Verified vendor / bidder role
// ═══════════════════════════════════════════════════════════════════════════

/// @title BidderNFT
/// @notice Soulbound NFT that represents a KYC-verified vendor eligible to
///         submit bids on active tenders.  Issued after off-chain identity
///         verification by an Admin.
/// @dev    Inherits BaseRoleNFT.  One token per address.  Non-transferable.
contract BidderNFT is BaseRoleNFT {
    constructor() BaseRoleNFT("TenderLedger Bidder Token", "TL-BIDDER") {}
}
