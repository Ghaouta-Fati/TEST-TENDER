// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../interfaces/IRoleNFT.sol";

/// @title BaseRoleNFT
/// @notice Abstract ERC-721 that implements IRoleNFT.
///         Concrete role contracts (GovNFT, AdminNFT, etc.) inherit from this.
///
/// @dev    Design choices:
///         - Non-transferable ("soulbound") — roles are identity-bound.
///         - One token per address; a second mint call reverts.
///         - Owner can mint (grant role) or revoke (burn all tokens for an address).
///         - tokenId is a monotonically increasing counter starting at 1.
abstract contract BaseRoleNFT is ERC721, Ownable, IRoleNFT {

    // ─────────────────────────────────────────────
    //  CUSTOM ERRORS
    // ─────────────────────────────────────────────

    error AlreadyHoldsRole(address account);
    error DoesNotHoldRole(address account);
    error Soulbound();

    // ─────────────────────────────────────────────
    //  STORAGE
    // ─────────────────────────────────────────────

    uint256 private _nextTokenId = 1;
    mapping(address => uint256) private _holderToken;

    // ─────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────

    event RoleMinted(address indexed to,   uint256 indexed tokenId);
    event RoleRevoked(address indexed from, uint256 indexed tokenId);

    // ─────────────────────────────────────────────
    //  CONSTRUCTOR
    // ─────────────────────────────────────────────

    constructor(string memory name_, string memory symbol_)
        ERC721(name_, symbol_)
        Ownable(msg.sender)
    {}

    // ─────────────────────────────────────────────
    //  IRoleNFT IMPLEMENTATION
    // ─────────────────────────────────────────────

    /// @inheritdoc IRoleNFT
    function hasRole(address account) external view override returns (bool) {
        return ERC721.balanceOf(account) > 0;
    }

    /// @inheritdoc IRoleNFT
    function mint(address to) external override onlyOwner {
        if (ERC721.balanceOf(to) != 0) revert AlreadyHoldsRole(to);
        uint256 tokenId = _nextTokenId++;
        _holderToken[to] = tokenId;
        _safeMint(to, tokenId);
        emit RoleMinted(to, tokenId);
    }

    /// @inheritdoc IRoleNFT
    function revoke(address from) external override onlyOwner {
        uint256 tokenId = _holderToken[from];
        if (tokenId == 0) revert DoesNotHoldRole(from);
        delete _holderToken[from];
        _burn(tokenId);
        emit RoleRevoked(from, tokenId);
    }

    // ─────────────────────────────────────────────
    //  SOULBOUND: DISABLE TRANSFERS
    // ─────────────────────────────────────────────

    /// @dev Overrides the ERC-721 update hook to block all peer-to-peer transfers.
    ///      Minting (from == address(0)) and burning (to == address(0)) are still allowed.
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }

    // ─────────────────────────────────────────────
    //  HELPERS
    // ─────────────────────────────────────────────

    function tokenOf(address account) external view returns (uint256) {
        return _holderToken[account];
    }

    function totalMinted() external view returns (uint256) {
        return _nextTokenId - 1;
    }
}
