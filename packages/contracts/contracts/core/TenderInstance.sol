// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "../libraries/TenderLib.sol";
import "../interfaces/ITenderInstance.sol";
import "../interfaces/IRoleNFT.sol";

/// @title TenderInstance
/// @notice Manages the full lifecycle of a single public tender, including
///         sealed-bid commit-reveal, escrow, multi-criteria scoring, winner
///         selection, and a complete on-chain audit trail.
///
/// @dev    Deployed once as an implementation contract by TenderFactory, then
///         cloned (EIP-1167 minimal proxy) for every new tender.
///         `initialize()` replaces the parametrised constructor so that each
///         cheap clone can be set up in a single factory transaction.
///
///         State machine:
///           DRAFT ──openTender()──▶ OPEN ──closeTender()──▶ CLOSED
///           CLOSED ──startEvaluation()──▶ REVEAL_PHASE ──finalise()──▶ EVALUATING
///           EVALUATING ──(auto)──▶ AWARDED
///           Any non-terminal state ──cancelTender()──▶ CANCELLED
///
///         Security patterns:
///         - ReentrancyGuard on all Ether-moving functions.
///         - Checks-Effects-Interactions throughout.
///         - Role-gated modifiers (AdminNFT / BidderNFT).
///         - Commit-reveal prevents bid snooping and front-running.
///         - Escrow slash penalises no-shows in reveal phase.
///         - `tenderOwner != address(0)` used as init-guard; the implementation
///           constructor sets it to a non-zero value to lock itself against
///           direct initialisation calls.
contract TenderInstance is ITenderInstance, ReentrancyGuard, Ownable {

    // ─────────────────────────────────────────────
    //  CUSTOM ERRORS
    // ─────────────────────────────────────────────

    error AlreadyInitialized();
    error ZeroAdminNFT();
    error ZeroBidderNFT();
    error InvalidWeights();
    error BidDeadlineInPast();
    error RevealBeforeBidDeadline();
    error CallerLacksAdminNFT();
    error CallerLacksBidderNFT();
    error IncorrectTenderStatus(TenderLib.TenderStatus expected, TenderLib.TenderStatus actual);
    error BidWindowStillOpen();
    error RevealWindowStillOpen();
    error TerminalState();
    error AlreadyRegistered();
    error InsufficientExperience();
    error InsufficientProjects();
    error BidDeadlinePassed();
    error ProfileNotRegistered();
    error DepositTooLow(uint256 amount);
    error BidAlreadyCommitted();
    error EmptyCommitment();
    error NoCommittedBid();
    error BidAlreadyRevealed();
    error TechnicalScoreTooHigh(uint256 score);
    error ValueOutOfRange(uint256 value, uint256 maxBudget);
    error DeliveryDaysOutOfRange(uint256 deliveryDays, uint256 maxDays);
    error NoBidToWithdraw();
    error BidNotWithdrawable();
    error ETHTransferFailed(address to, uint256 amount);
    error RevealDeadlinePassed();

    // ─────────────────────────────────────────────
    //  CONSTANTS
    // ─────────────────────────────────────────────

    uint256 public constant MIN_DEPOSIT        = 0.01 ether;
    uint256 public constant SLASH_BPS          = 1000;
    uint256 public constant MAX_TECHNICAL_SCORE = 100;

    // ─────────────────────────────────────────────
    //  STORAGE
    //  Fields that were `immutable` in the original are plain storage here
    //  because EIP-1167 clones share the implementation's bytecode but have
    //  their own fresh storage — immutables are baked into bytecode and cannot
    //  differ between clones.
    // ─────────────────────────────────────────────

    IRoleNFT public adminNFT;
    IRoleNFT public bidderNFT;
    uint256  public tenderId;

    TenderLib.TenderMetadata internal metadata;
    TenderLib.TenderCriteria internal storedCriteria;

    TenderLib.TenderStatus public status;

    address public tenderOwner;   // also doubles as the init-guard (non-zero = initialised)
    address public winner;
    uint256 public winningNFTId;

    address[]                            private _bidderList;
    mapping(address => TenderLib.Bid)    private _bids;
    mapping(address => TenderLib.BidderProfile) private _profiles;
    TenderLib.RankingEntry[]             private _ranking;
    TenderLib.AuditEvent[]               private _auditLog;

    // ─────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────

    event TenderOpened(address indexed tenderInstance, uint256 indexed tenderId);
    event TenderClosed(address indexed tenderInstance, uint256 indexed tenderId, uint256 totalBids);
    event RevealPhaseStarted(address indexed tenderInstance, uint256 indexed tenderId);

    event BidCommitted(uint256 indexed tenderId, address indexed bidder, uint256 escrowAmount, uint256 timestamp);
    event BidRevealed(uint256 indexed tenderId, address indexed bidder, uint256 revealedValue, uint256 technicalScore, uint256 deliveryDays);
    event BidWithdrawn(uint256 indexed tenderId, address indexed bidder);
    event BidInvalidated(uint256 indexed tenderId, address indexed bidder, string reason);

    event DepositSlashed(uint256 indexed tenderId, address indexed bidder, uint256 slashedAmount);
    event WinnerSelected(uint256 indexed tenderId, address indexed winner, uint256 finalScore, uint256 bidValue);
    event RankingPublished(uint256 indexed tenderId, uint256 participantCount);
    event FundsTransferred(uint256 indexed tenderId, address indexed recipient, uint256 amount, string transferType);
    event NFTMinted(uint256 indexed tenderId, address indexed winner, uint256 tokenId);
    event TenderCancelled(uint256 indexed tenderId, string reason);

    // ─────────────────────────────────────────────
    //  MODIFIERS
    // ─────────────────────────────────────────────

    modifier onlyAdmin() {
        if (!adminNFT.hasRole(msg.sender)) revert CallerLacksAdminNFT();
        _;
    }

    modifier onlyBidder() {
        if (!bidderNFT.hasRole(msg.sender)) revert CallerLacksBidderNFT();
        _;
    }

    modifier inStatus(TenderLib.TenderStatus expected) {
        if (status != expected) revert IncorrectTenderStatus(expected, status);
        _;
    }

    // ─────────────────────────────────────────────
    //  CONSTRUCTOR  (implementation lock)
    // ─────────────────────────────────────────────

    /// @dev Sets `tenderOwner` to a non-zero value so the implementation
    ///      contract itself can never be `initialize()`-d by anyone.
    ///      Every EIP-1167 clone starts with fresh zero storage and will
    ///      pass the init-guard check in `initialize()`.
    constructor() Ownable(msg.sender) {
        tenderOwner = msg.sender; // non-zero — locks the implementation
    }

    // ─────────────────────────────────────────────
    //  INITIALIZER  (called by TenderFactory on each clone)
    // ─────────────────────────────────────────────

    /// @notice One-time setup for a freshly cloned TenderInstance.
    /// @dev    Uses `tenderOwner != address(0)` as the init-guard.
    ///         The factory must call this immediately after cloning;
    ///         `msg.sender` (the factory) becomes the Ownable owner so it
    ///         can later call `finalise()`.
    function initialize(
        uint256                         _tenderId,
        address                         _tenderOwner,
        TenderLib.TenderMetadata calldata _metadata,
        TenderLib.TenderCriteria calldata _criteria,
        address                         _adminNFT,
        address                         _bidderNFT
    ) external {
        if (tenderOwner != address(0))                     revert AlreadyInitialized();
        if (_adminNFT   == address(0))                     revert ZeroAdminNFT();
        if (_bidderNFT  == address(0))                     revert ZeroBidderNFT();
        if (!TenderLib.validateWeights(_criteria))         revert InvalidWeights();
        if (_metadata.deadlineBid    <= block.timestamp)   revert BidDeadlineInPast();
        if (_metadata.deadlineReveal <= _metadata.deadlineBid) revert RevealBeforeBidDeadline();

        _transferOwnership(msg.sender); // factory becomes owner

        tenderId       = _tenderId;
        tenderOwner    = _tenderOwner; // non-zero — marks as initialised
        metadata       = _metadata;
        storedCriteria = _criteria;
        adminNFT       = IRoleNFT(_adminNFT);
        bidderNFT      = IRoleNFT(_bidderNFT);
        status         = TenderLib.TenderStatus.DRAFT;

        _logAudit("TenderCreated", "Tender instance deployed in DRAFT status");
    }

    // ─────────────────────────────────────────────
    //  LIFECYCLE  (Admin-gated)
    // ─────────────────────────────────────────────

    /// @inheritdoc ITenderInstance
    function openTender()
        external override onlyAdmin inStatus(TenderLib.TenderStatus.DRAFT)
    {
        status = TenderLib.TenderStatus.OPEN;
        emit TenderOpened(address(this), tenderId);
        _logAudit("TenderOpened", "Tender status advanced to OPEN");
    }

    /// @inheritdoc ITenderInstance
    function closeTender()
        external override inStatus(TenderLib.TenderStatus.OPEN)
    {
        if (!(adminNFT.hasRole(msg.sender) || block.timestamp >= metadata.deadlineBid))
            revert BidWindowStillOpen();

        status = TenderLib.TenderStatus.CLOSED;
        emit TenderClosed(address(this), tenderId, _bidderList.length);
        _logAudit("TenderClosed", string(abi.encodePacked(
            "Bid window closed with ", TenderLib.uintToStr(_bidderList.length), " commitments"
        )));
    }

    /// @inheritdoc ITenderInstance
    function startEvaluation()
        external override onlyAdmin inStatus(TenderLib.TenderStatus.CLOSED)
    {
        status = TenderLib.TenderStatus.REVEAL_PHASE;
        emit RevealPhaseStarted(address(this), tenderId);
        _logAudit("RevealPhaseStarted", "Reveal phase is now active");
    }

    /// @notice Finalise the tender after the reveal deadline.
    ///         Slashes non-revealers, scores all valid bids, selects winner.
    /// @dev    `onlyOwner` == only TenderFactory.
    function finalise(uint256 _winningNFTId)
        external onlyOwner inStatus(TenderLib.TenderStatus.REVEAL_PHASE)
    {
        if (block.timestamp < metadata.deadlineReveal) revert RevealWindowStillOpen();

        status = TenderLib.TenderStatus.EVALUATING;
        _logAudit("EvaluationStarted", "Scoring all revealed bids");

        _slashNonRevealers();
        _scoreBids();
        _buildRanking();

        winner       = _ranking.length > 0 ? _ranking[0].bidder : address(0);
        winningNFTId = _winningNFTId;
        status       = TenderLib.TenderStatus.AWARDED;

        if (winner != address(0)) {
            emit WinnerSelected(tenderId, winner, _ranking[0].finalScore, _ranking[0].bidValue);
            emit NFTMinted(tenderId, winner, _winningNFTId);
            _logAudit("WinnerSelected", string(abi.encodePacked(
                "Winner: ", TenderLib.addrToStr(winner),
                " Score: ", TenderLib.uintToStr(_ranking[0].finalScore)
            )));
        }

        _settleEscrow();
    }

    /// @inheritdoc ITenderInstance
    function cancelTender() external override onlyAdmin {
        if (status == TenderLib.TenderStatus.AWARDED || status == TenderLib.TenderStatus.CANCELLED)
            revert TerminalState();

        status = TenderLib.TenderStatus.CANCELLED;
        _refundAll();
        emit TenderCancelled(tenderId, "Cancelled by admin");
        _logAudit("TenderCancelled", "All deposits refunded");
    }

    // ─────────────────────────────────────────────
    //  BIDDER REGISTRATION
    // ─────────────────────────────────────────────

    /// @inheritdoc ITenderInstance
    function registerBidder(TenderLib.BidderProfile calldata profile)
        external override onlyBidder
    {
        if (_profiles[msg.sender].registered)                                revert AlreadyRegistered();
        if (profile.experienceYears  < storedCriteria.minExperienceYears)    revert InsufficientExperience();
        if (profile.completedProjects < storedCriteria.requiredProjects)     revert InsufficientProjects();

        _profiles[msg.sender]            = profile;
        _profiles[msg.sender].registered = true;
        _logAudit("BidderRegistered", string(abi.encodePacked(
            "Bidder ", TenderLib.addrToStr(msg.sender), " registered"
        )));
    }

    // ─────────────────────────────────────────────
    //  COMMIT-REVEAL BIDDING
    // ─────────────────────────────────────────────

    /// @inheritdoc ITenderInstance
    function submitCommit(bytes32 commitment)
        external payable override onlyBidder
        inStatus(TenderLib.TenderStatus.OPEN) nonReentrant
    {
        if (block.timestamp >= metadata.deadlineBid)  revert BidDeadlinePassed();
        if (!_profiles[msg.sender].registered)        revert ProfileNotRegistered();
        if (msg.value < MIN_DEPOSIT)                  revert DepositTooLow(msg.value);
        if (_bids[msg.sender].committedAt != 0)       revert BidAlreadyCommitted();
        if (commitment == bytes32(0))                 revert EmptyCommitment();

        _bids[msg.sender] = TenderLib.Bid({
            commitment:     commitment,
            revealedValue:  0,
            nonce:          bytes32(0),
            status:         TenderLib.BidStatus.COMMITTED,
            committedAt:    block.timestamp,
            revealedAt:     0,
            escrowAmount:   msg.value,
            technicalScore: 0,
            deliveryDays:   0,
            finalScore:     0,
            rank:           0
        });
        _bidderList.push(msg.sender);

        emit BidCommitted(tenderId, msg.sender, msg.value, block.timestamp);
        _logAudit("BidCommitted", string(abi.encodePacked(
            "Bid committed by ", TenderLib.addrToStr(msg.sender)
        )));
    }

    /// @inheritdoc ITenderInstance
    function revealBid(
        uint256 value,
        bytes32 nonce,
        uint256 technicalScore,
        uint256 deliveryDays
    )
        external override inStatus(TenderLib.TenderStatus.REVEAL_PHASE) nonReentrant
    {
        if (block.timestamp >= metadata.deadlineReveal) revert RevealDeadlinePassed();

        TenderLib.Bid storage bid = _bids[msg.sender];
        if (bid.committedAt == 0)                                               revert NoCommittedBid();
        if (bid.status != TenderLib.BidStatus.COMMITTED)                       revert BidAlreadyRevealed();
        if (technicalScore > MAX_TECHNICAL_SCORE)                               revert TechnicalScoreTooHigh(technicalScore);
        if (value == 0 || value > storedCriteria.maxBudget)                    revert ValueOutOfRange(value, storedCriteria.maxBudget);
        if (deliveryDays == 0 || deliveryDays > storedCriteria.maxDeliveryDays) revert DeliveryDaysOutOfRange(deliveryDays, storedCriteria.maxDeliveryDays);

        bytes32 expected = TenderLib.buildCommitment(value, nonce, msg.sender);
        if (expected != bid.commitment) {
            bid.status = TenderLib.BidStatus.INVALID;
            emit BidInvalidated(tenderId, msg.sender, "Commitment mismatch");
            _logAudit("BidInvalidated", string(abi.encodePacked(
                "Commitment mismatch for ", TenderLib.addrToStr(msg.sender)
            )));
            return;
        }

        bid.revealedValue  = value;
        bid.nonce          = nonce;
        bid.technicalScore = technicalScore;
        bid.deliveryDays   = deliveryDays;
        bid.status         = TenderLib.BidStatus.REVEALED;
        bid.revealedAt     = block.timestamp;

        emit BidRevealed(tenderId, msg.sender, value, technicalScore, deliveryDays);
        _logAudit("BidRevealed", string(abi.encodePacked(
            "Bid revealed by ", TenderLib.addrToStr(msg.sender),
            " value=", TenderLib.uintToStr(value)
        )));
    }

    /// @inheritdoc ITenderInstance
    function withdrawBid()
        external override inStatus(TenderLib.TenderStatus.OPEN) nonReentrant
    {
        TenderLib.Bid storage bid = _bids[msg.sender];
        if (bid.committedAt == 0)                           revert NoBidToWithdraw();
        if (bid.status != TenderLib.BidStatus.COMMITTED)   revert BidNotWithdrawable();
        if (block.timestamp >= metadata.deadlineBid)        revert BidDeadlinePassed();

        uint256 refundAmount = bid.escrowAmount;
        bid.status       = TenderLib.BidStatus.WITHDRAWN;
        bid.escrowAmount = 0;

        _safeTransferETH(msg.sender, refundAmount);

        emit BidWithdrawn(tenderId, msg.sender);
        emit FundsTransferred(tenderId, msg.sender, refundAmount, "REFUND");
        _logAudit("BidWithdrawn", string(abi.encodePacked(
            TenderLib.addrToStr(msg.sender), " withdrew bid"
        )));
    }

    // ─────────────────────────────────────────────
    //  GETTERS  (ITenderInstance)
    // ─────────────────────────────────────────────

    /// @inheritdoc ITenderInstance
    function getTenderDetails() external view override returns (
        TenderLib.TenderMetadata memory outMetadata,
        TenderLib.TenderCriteria  memory outCriteria,
        TenderLib.TenderStatus           outStatus,
        address                          outOwner,
        uint256                          outBidCount
    ) {
        return (metadata, storedCriteria, status, tenderOwner, _bidderList.length);
    }

    /// @inheritdoc ITenderInstance
    function getAllBids() external view override returns (
        address[]       memory bidders,
        TenderLib.Bid[] memory bids
    ) {
        uint256 len = _bidderList.length;
        bidders = new address[](len);
        bids    = new TenderLib.Bid[](len);
        for (uint256 i = 0; i < len; i++) {
            bidders[i] = _bidderList[i];
            bids[i]    = _bids[_bidderList[i]];
        }
    }

    /// @inheritdoc ITenderInstance
    function getWinner() external view override returns (
        address       _winner,
        TenderLib.Bid memory winningBid,
        uint256       _winningNFTId
    ) {
        return (winner, _bids[winner], winningNFTId);
    }

    /// @inheritdoc ITenderInstance
    function getRanking() external view override returns (TenderLib.RankingEntry[] memory) {
        return _ranking;
    }

    /// @inheritdoc ITenderInstance
    function getAuditLog() external view override returns (TenderLib.AuditEvent[] memory) {
        return _auditLog;
    }

    function getBidderProfile(address bidder) external view returns (TenderLib.BidderProfile memory) {
        return _profiles[bidder];
    }

    function getBid(address bidder) external view returns (TenderLib.Bid memory) {
        return _bids[bidder];
    }

    function criteria() external view returns (TenderLib.TenderCriteria memory) {
        return storedCriteria;
    }

    function metadata_deadlineReveal() external view returns (uint256) {
        return metadata.deadlineReveal;
    }

    function getMetadata() external view returns (TenderLib.TenderMetadata memory) {
        return metadata;
    }

    // ─────────────────────────────────────────────
    //  REVIEW LOG
    //  JSON builders are now delegated to TenderLib (public library functions)
    //  instead of being embedded here, keeping clone bytecode smaller.
    // ─────────────────────────────────────────────

    /// @inheritdoc ITenderInstance
    function reviewLog() external view override returns (string memory) {
        // Collect arrays once to pass to library JSON builders.
        uint256 len                 = _bidderList.length;
        address[]       memory bidders = new address[](len);
        TenderLib.Bid[] memory bids    = new TenderLib.Bid[](len);
        for (uint256 i = 0; i < len; i++) {
            bidders[i] = _bidderList[i];
            bids[i]    = _bids[_bidderList[i]];
        }

        string memory bidsJson    = TenderLib.buildBidsJson(bidders, bids);
        string memory rankingJson = TenderLib.buildRankingJson(_ranking);
        string memory auditJson   = TenderLib.buildAuditJson(_auditLog);

        return string(abi.encodePacked(
            '{"tenderId":"',       TenderLib.uintToStr(tenderId),
            '","tenderAddress":"', TenderLib.addrToStr(address(this)),
            '","title":"',         metadata.title,
            '","country":"',       metadata.country,
            '","city":"',          metadata.city,
            '","ipfsCid":"',       metadata.ipfsCid,
            '","deadlineBid":',    TenderLib.uintToStr(metadata.deadlineBid),
            ',"deadlineReveal":',  TenderLib.uintToStr(metadata.deadlineReveal),
            ',"status":"',         _statusStr(),
            '","maxBudget":',      TenderLib.uintToStr(storedCriteria.maxBudget),
            ',"winner":"',         TenderLib.addrToStr(winner),
            '","winningNFTId":',   TenderLib.uintToStr(winningNFTId),
            ',"bids":',            bidsJson,
            ',"ranking":',         rankingJson,
            ',"auditLog":',        auditJson,
            '}'
        ));
    }

    // ─────────────────────────────────────────────
    //  INTERNAL: EVALUATION
    // ─────────────────────────────────────────────

    function _slashNonRevealers() internal {
        for (uint256 i = 0; i < _bidderList.length; i++) {
            address bidder            = _bidderList[i];
            TenderLib.Bid storage bid = _bids[bidder];
            if (bid.status != TenderLib.BidStatus.COMMITTED) continue;

            bid.status = TenderLib.BidStatus.INVALID;
            uint256 slashAmt  = (bid.escrowAmount * SLASH_BPS) / 10_000;
            uint256 refundAmt = bid.escrowAmount - slashAmt;
            bid.escrowAmount  = 0;

            if (refundAmt > 0) _safeTransferETH(bidder, refundAmt);

            emit DepositSlashed(tenderId, bidder, slashAmt);
            emit FundsTransferred(tenderId, bidder, refundAmt, "SLASH");
            _logAudit("DepositSlashed", string(abi.encodePacked(TenderLib.addrToStr(bidder), " slashed")));
        }
    }

    function _scoreBids() internal {
        for (uint256 i = 0; i < _bidderList.length; i++) {
            address bidder            = _bidderList[i];
            TenderLib.Bid storage bid = _bids[bidder];
            if (bid.status != TenderLib.BidStatus.REVEALED) continue;

            bid.finalScore = TenderLib.computeFinalScore(
                bid.technicalScore,
                TenderLib.normaliseInverse(bid.revealedValue, storedCriteria.maxBudget),
                TenderLib.normaliseInverse(bid.deliveryDays,  storedCriteria.maxDeliveryDays),
                storedCriteria
            );
        }
    }

    function _buildRanking() internal {
        address[] memory revealed = new address[](_bidderList.length);
        uint256 count;
        for (uint256 i = 0; i < _bidderList.length; i++) {
            if (_bids[_bidderList[i]].status == TenderLib.BidStatus.REVEALED)
                revealed[count++] = _bidderList[i];
        }

        // Insertion sort descending by finalScore
        for (uint256 i = 1; i < count; i++) {
            address key   = revealed[i];
            uint256 score = _bids[key].finalScore;
            uint256 j     = i;
            while (j > 0 && _bids[revealed[j - 1]].finalScore < score) {
                revealed[j] = revealed[j - 1];
                j--;
            }
            revealed[j] = key;
        }

        for (uint256 i = 0; i < count; i++) {
            address b    = revealed[i];
            _bids[b].rank = i + 1;
            _ranking.push(TenderLib.RankingEntry({
                bidder:     b,
                finalScore: _bids[b].finalScore,
                bidValue:   _bids[b].revealedValue,
                rank:       i + 1
            }));
        }

        emit RankingPublished(tenderId, count);
    }

    function _settleEscrow() internal {
        for (uint256 i = 0; i < _bidderList.length; i++) {
            address bidder            = _bidderList[i];
            TenderLib.Bid storage bid = _bids[bidder];
            if (bid.status != TenderLib.BidStatus.REVEALED || bidder == winner) continue;

            uint256 refund   = bid.escrowAmount;
            if (refund == 0) continue;
            bid.escrowAmount = 0;
            _safeTransferETH(bidder, refund);
            emit FundsTransferred(tenderId, bidder, refund, "REFUND");
        }
    }

    function _refundAll() internal {
        for (uint256 i = 0; i < _bidderList.length; i++) {
            address bidder            = _bidderList[i];
            TenderLib.Bid storage bid = _bids[bidder];
            uint256 amount            = bid.escrowAmount;
            if (amount == 0) continue;
            bid.escrowAmount = 0;
            _safeTransferETH(bidder, amount);
            emit FundsTransferred(tenderId, bidder, amount, "REFUND");
        }
    }

    // ─────────────────────────────────────────────
    //  INTERNAL: HELPERS
    // ─────────────────────────────────────────────

    function _logAudit(string memory eventType, string memory details) internal {
        _auditLog.push(TenderLib.AuditEvent({
            eventType: eventType,
            details:   details,
            timestamp: block.timestamp
        }));
    }

    function _safeTransferETH(address to, uint256 amount) internal {
        if (amount == 0 || to == address(0)) return;
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert ETHTransferFailed(to, amount);
    }

    function _statusStr() internal view returns (string memory) {
        TenderLib.TenderStatus s = status;
        if (s == TenderLib.TenderStatus.DRAFT)        return "DRAFT";
        if (s == TenderLib.TenderStatus.OPEN)         return "OPEN";
        if (s == TenderLib.TenderStatus.CLOSED)       return "CLOSED";
        if (s == TenderLib.TenderStatus.REVEAL_PHASE) return "REVEAL_PHASE";
        if (s == TenderLib.TenderStatus.EVALUATING)   return "EVALUATING";
        if (s == TenderLib.TenderStatus.AWARDED)      return "AWARDED";
        return "CANCELLED";
    }

    // ─────────────────────────────────────────────
    //  RECEIVE / FALLBACK
    // ─────────────────────────────────────────────

    receive() external payable {}
}
