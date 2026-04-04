// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/proxy/Clones.sol";
import "../libraries/TenderLib.sol";
import "../interfaces/IRoleNFT.sol";
import "../tokens/WinningNFT.sol";
import "./TenderInstance.sol";

/// @title TenderFactory
/// @notice Registry and deployment hub for the TenderLedger protocol.
///
///         Responsibilities:
///         1. Accept the TenderInstance implementation address at construction
///            time (deployed separately to keep constructor gas manageable).
///         2. Clone that implementation (EIP-1167 minimal proxy) per tender.
///         3. Maintain a global registry of all deployed tender clones.
///         4. Own the WinningNFT contract so it can mint award tokens.
///         5. Orchestrate the finalise() call ensuring atomic winner declaration.
///         6. Expose registry getters for the NestJS backend and frontend.
///
/// @dev    TenderInstance is no longer deployed inside this constructor.
///         The deploy script deploys TenderInstance independently, then passes
///         its address here.  This splits the gas across two transactions and
///         avoids the out-of-gas revert on networks with tight block gas limits.
contract TenderFactory is Ownable, ReentrancyGuard {

    // ─────────────────────────────────────────────
    //  CUSTOM ERRORS
    // ─────────────────────────────────────────────

    error UnauthorizedAdmin();
    error ZeroAddress(string parameter);
    error InvalidCriteriaWeights();
    error InvalidDeadline(string phase);
    error EmptyTenderTitle();
    error TenderNotFound(uint256 tenderId);
    error InvalidTenderStatus(TenderLib.TenderStatus current);
    error RevealWindowOpen();

    // ─────────────────────────────────────────────
    //  STORAGE
    // ─────────────────────────────────────────────

    uint256 private _nextTenderId = 1;

    /// @notice The WinningNFT contract owned exclusively by this factory.
    WinningNFT public immutable winningNFT;

    /// @notice The deployed TenderInstance implementation.
    ///         All tenders are EIP-1167 clones of this address.
    ///         Passed in at construction time; deployed in a separate transaction.
    address public immutable tenderImplementation;

    IRoleNFT public adminNFT;
    IRoleNFT public bidderNFT;
    IRoleNFT public auditorNFT;

    mapping(uint256 => address) public tenderInstances;
    uint256[]                   private _allTenderIds;
    mapping(address => uint256[]) private _ownerTenders;

    // ─────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────

    event TenderCreated(
        uint256 indexed tenderId,
        address indexed tenderInstance,
        address indexed tenderOwner,
        string  title
    );

    event TenderFinalised(
        uint256 indexed tenderId,
        address indexed tenderInstance,
        address indexed winner,
        uint256 winningNFTId
    );

    event RoleContractUpdated(string role, address indexed newAddress);

    // ─────────────────────────────────────────────
    //  MODIFIER
    // ─────────────────────────────────────────────

    modifier onlyAdmin() {
        if (!adminNFT.hasRole(msg.sender)) revert UnauthorizedAdmin();
        _;
    }

    // ─────────────────────────────────────────────
    //  CONSTRUCTOR
    // ─────────────────────────────────────────────

    /// @notice Deploy the factory and wire all dependencies.
    /// @param  _adminNFT              Address of the AdminNFT contract
    /// @param  _bidderNFT             Address of the BidderNFT contract
    /// @param  _auditorNFT            Address of the AuditorNFT contract
    /// @param  _tenderImplementation  Address of the already-deployed
    ///                                TenderInstance implementation contract
    constructor(
        address _adminNFT,
        address _bidderNFT,
        address _auditorNFT,
        address _tenderImplementation
    ) Ownable(msg.sender) {
        if (_adminNFT             == address(0)) revert ZeroAddress("adminNFT");
        if (_bidderNFT            == address(0)) revert ZeroAddress("bidderNFT");
        if (_auditorNFT           == address(0)) revert ZeroAddress("auditorNFT");
        if (_tenderImplementation == address(0)) revert ZeroAddress("tenderImplementation");

        adminNFT             = IRoleNFT(_adminNFT);
        bidderNFT            = IRoleNFT(_bidderNFT);
        auditorNFT           = IRoleNFT(_auditorNFT);
        tenderImplementation = _tenderImplementation;

        // WinningNFT is small — safe to deploy here.
        winningNFT = new WinningNFT();
    }

    // ─────────────────────────────────────────────
    //  TENDER CREATION
    // ─────────────────────────────────────────────

    /// @notice Clone the implementation and initialise the new tender.
    /// @param  _metadata   Descriptive fields (title, dates, IPFS CID)
    /// @param  _criteria   Scoring weights and thresholds
    /// @return tenderId    The new tender's unique ID
    /// @return instance    Address of the deployed clone
    function createTender(
        TenderLib.TenderMetadata calldata _metadata,
        TenderLib.TenderCriteria calldata _criteria
    ) external onlyAdmin returns (uint256 tenderId, address instance) {
        if (!TenderLib.validateWeights(_criteria))             revert InvalidCriteriaWeights();
        if (_metadata.deadlineBid    <= block.timestamp)       revert InvalidDeadline("bid");
        if (_metadata.deadlineReveal <= _metadata.deadlineBid) revert InvalidDeadline("reveal");
        if (bytes(_metadata.title).length == 0)                revert EmptyTenderTitle();

        tenderId = _nextTenderId++;

        instance = Clones.clone(tenderImplementation);
        TenderInstance(payable(instance)).initialize(
            tenderId,
            msg.sender,
            _metadata,
            _criteria,
            address(adminNFT),
            address(bidderNFT)
        );

        tenderInstances[tenderId] = instance;
        _allTenderIds.push(tenderId);
        _ownerTenders[msg.sender].push(tenderId);

        emit TenderCreated(tenderId, instance, msg.sender, _metadata.title);
    }

    // ─────────────────────────────────────────────
    //  FINALISATION
    // ─────────────────────────────────────────────

    /// @notice Finalise a tender: mint the WinningNFT then call finalise().
    /// @param  tenderId      The tender to finalise
    /// @param  metadataUri   IPFS URI for the winner certificate metadata
    function finaliseTender(uint256 tenderId, string calldata metadataUri)
        external onlyAdmin nonReentrant
    {
        address instanceAddr = tenderInstances[tenderId];
        if (instanceAddr == address(0)) revert TenderNotFound(tenderId);

        TenderInstance ti = TenderInstance(payable(instanceAddr));

        if (ti.status() != TenderLib.TenderStatus.REVEAL_PHASE)
            revert InvalidTenderStatus(ti.status());
        if (block.timestamp < ti.metadata_deadlineReveal())
            revert RevealWindowOpen();

        address prospectiveWinner = _getProspectiveWinner(ti);

        uint256 nftId;
        if (prospectiveWinner != address(0)) {
            nftId = winningNFT.mintWinnerToken(prospectiveWinner, instanceAddr, metadataUri);
        }

        ti.finalise(nftId);

        emit TenderFinalised(tenderId, instanceAddr, ti.winner(), nftId);
    }

    // ─────────────────────────────────────────────
    //  ROLE CONTRACT MANAGEMENT  (Owner-only)
    // ─────────────────────────────────────────────

    function setAdminNFT(address newAddr) external onlyOwner {
        if (newAddr == address(0)) revert ZeroAddress("adminNFT");
        adminNFT = IRoleNFT(newAddr);
        emit RoleContractUpdated("ADMIN", newAddr);
    }

    function setBidderNFT(address newAddr) external onlyOwner {
        if (newAddr == address(0)) revert ZeroAddress("bidderNFT");
        bidderNFT = IRoleNFT(newAddr);
        emit RoleContractUpdated("BIDDER", newAddr);
    }

    function setAuditorNFT(address newAddr) external onlyOwner {
        if (newAddr == address(0)) revert ZeroAddress("auditorNFT");
        auditorNFT = IRoleNFT(newAddr);
        emit RoleContractUpdated("AUDITOR", newAddr);
    }

    // ─────────────────────────────────────────────
    //  GETTERS  (Frontend / Backend)
    // ─────────────────────────────────────────────

    function totalTenders() external view returns (uint256) {
        return _allTenderIds.length;
    }

    function getAllTenderIds() external view returns (uint256[] memory) {
        return _allTenderIds;
    }

    function getTendersByOwner(address owner) external view returns (uint256[] memory) {
        return _ownerTenders[owner];
    }

    function getTenderPage(uint256 offset, uint256 limit)
        external view
        returns (uint256[] memory ids, address[] memory addresses)
    {
        uint256 total = _allTenderIds.length;
        if (offset >= total) return (new uint256[](0), new address[](0));

        uint256 end  = offset + limit > total ? total : offset + limit;
        uint256 size = end - offset;

        ids       = new uint256[](size);
        addresses = new address[](size);
        for (uint256 i = 0; i < size; i++) {
            uint256 tid  = _allTenderIds[offset + i];
            ids[i]       = tid;
            addresses[i] = tenderInstances[tid];
        }
    }

    function getTenderAddress(uint256 tid) external view returns (address) {
        return tenderInstances[tid];
    }

    // ─────────────────────────────────────────────
    //  INTERNAL HELPER
    // ─────────────────────────────────────────────

    /// @dev Scan REVEALED bids to find the highest preliminary score.  O(n).
    function _getProspectiveWinner(TenderInstance ti)
        internal view returns (address best)
    {
        (address[] memory bidders, TenderLib.Bid[] memory bids) = ti.getAllBids();
        TenderLib.TenderCriteria memory crit = ti.criteria();

        uint256 bestScore;
        for (uint256 i = 0; i < bidders.length; i++) {
            if (bids[i].status != TenderLib.BidStatus.REVEALED) continue;
            uint256 fs = TenderLib.computeFinalScore(
                bids[i].technicalScore,
                TenderLib.normaliseInverse(bids[i].revealedValue, crit.maxBudget),
                TenderLib.normaliseInverse(bids[i].deliveryDays,  crit.maxDeliveryDays),
                crit
            );
            if (fs > bestScore) { bestScore = fs; best = bidders[i]; }
        }
    }
}
