// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title WinningNFT
/// @notice ERC-721 proof-of-win token minted to the winner of each tender.
///
/// @dev    Key design choices:
///         - Only the TenderFactory (owner) can call `mintWinnerToken`.
///         - Each token carries the address of its originating `TenderInstance`
///           so authenticity is fully traceable on-chain.
///         - Tokens ARE transferable (unlike role NFTs) because ownership of
///           the award certificate may legitimately change hands.
///         - tokenURI is stored per-token and can point to IPFS metadata.
contract WinningNFT is ERC721, Ownable {

    // ─────────────────────────────────────────────
    //  STORAGE
    // ─────────────────────────────────────────────

    /// @dev Auto-incrementing token counter (starts at 1)
    uint256 private _nextTokenId = 1;

    /// @notice Maps tokenId → the TenderInstance that generated the award
    mapping(uint256 => address) public tenderOf;

    /// @notice Maps tokenId → optional IPFS metadata URI
    mapping(uint256 => string) private _tokenURIs;

    // ─────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────

    /// @notice Emitted when a winner NFT is minted
    /// @param  tokenId         The newly minted token
    /// @param  winner          Address that received the token
    /// @param  tenderInstance  TenderInstance that triggered the mint
    event WinnerNFTMinted(
        uint256 indexed tokenId,
        address indexed winner,
        address indexed tenderInstance
    );

    // ─────────────────────────────────────────────
    //  CONSTRUCTOR
    // ─────────────────────────────────────────────

    constructor() ERC721("TenderLedger Winner", "TL-WIN") Ownable(msg.sender) {}

    // ─────────────────────────────────────────────
    //  MINT
    // ─────────────────────────────────────────────

    /// @notice Mint a winner token to `winner`, linking it to `tenderInstance`.
    /// @dev    Only callable by the TenderFactory (owner of this contract).
    ///         Called automatically when TenderInstance finalises evaluation.
    /// @param  winner          Recipient — the winning bidder
    /// @param  tenderInstance  Address of the originating TenderInstance
    /// @param  metadataUri     Optional IPFS URI for award metadata
    /// @return tokenId         ID of the newly minted token
    function mintWinnerToken(
        address winner,
        address tenderInstance,
        string calldata metadataUri
    ) external onlyOwner returns (uint256 tokenId) {
        require(winner != address(0), "WinningNFT: zero address");
        require(tenderInstance != address(0), "WinningNFT: zero tender address");

        tokenId = _nextTokenId++;
        tenderOf[tokenId] = tenderInstance;

        if (bytes(metadataUri).length > 0) {
            _tokenURIs[tokenId] = metadataUri;
        }

        _safeMint(winner, tokenId);
        emit WinnerNFTMinted(tokenId, winner, tenderInstance);
    }

    // ─────────────────────────────────────────────
    //  METADATA
    // ─────────────────────────────────────────────

    /// @notice ERC-721 tokenURI override returning per-token IPFS URI.
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        string memory uri = _tokenURIs[tokenId];
        return bytes(uri).length > 0 ? uri : "";
    }

    /// @notice Total winner tokens minted across all tenders.
    function totalMinted() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    /// @notice Check whether a token exists (not yet burned).
    function exists(uint256 tokenId) external view returns (bool) {
        return _ownerOf(tokenId) != address(0);
    }
}
