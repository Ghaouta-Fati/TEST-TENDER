// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title IRoleNFT
/// @notice Minimal interface that every role-based NFT in TenderLedger must implement.
///         Holding a token from a role contract is the on-chain proof of that role.
interface IRoleNFT {

    /// @notice Check whether `account` holds at least one token from this role contract.
    /// @param  account  The address to check
    /// @return True if the address is a role holder
    function hasRole(address account) external view returns (bool);

    /// @notice Mint a new role token to `to`.
    /// @dev    Only callable by authorised minters (typically the contract owner or factory).
    /// @param  to  Recipient address
    function mint(address to) external;

    /// @notice Burn all role tokens held by `from`, effectively revoking the role.
    /// @dev    Only callable by authorised actors.
    /// @param  from  Address whose role should be revoked
    function revoke(address from) external;
}
