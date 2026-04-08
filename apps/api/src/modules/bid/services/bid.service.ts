import { Injectable, Logger } from '@nestjs/common';
import { ContractRegistryService } from '../../blockchain/services/contract-registry.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { TenderService } from '../../tender/services/tender.service';
import {
  RegisterBidderDto,
  RevealBidDto,
  SubmitCommitDto,
} from '../dto/bid.dto';
import { BidMapper } from '../mappers/bid.mapper';

/**
 * @notice Business logic for the bidding lifecycle on a TenderInstance.
 * @dev All operations resolve the clone address through TenderService and
 *      then act on the typed TenderInstance contract.
 */
@Injectable()
export class BidService {
  private readonly logger = new Logger(BidService.name);

  constructor(
    private readonly registry: ContractRegistryService,
    private readonly blockchain: BlockchainService,
    private readonly tenderService: TenderService,
  ) {}

  /**
   * @notice Registers the caller as a bidder on a tender instance.
   * @param tenderId The tender id.
   * @param dto Bidder profile information.
   */
  async registerBidder(tenderId: string, dto: RegisterBidderDto) {
    const instance = await this.resolveInstance(tenderId);
    const profile = BidMapper.toBidderProfileStruct(dto);

    const receipt = await this.blockchain.sendTx(
      instance.registerBidder(profile),
      `TenderInstance.registerBidder#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Submits a sealed bid commit with escrow value attached.
   * @dev The escrow amount is forwarded as msg.value to the payable
   *      submitCommit function.
   */
  async submitCommit(tenderId: string, dto: SubmitCommitDto) {
    const instance = await this.resolveInstance(tenderId);

    const receipt = await this.blockchain.sendTx(
      instance.submitCommit(dto.commitment, {
        value: BigInt(dto.escrowAmount),
      }),
      `TenderInstance.submitCommit#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Reveals a previously committed bid.
   */
  async revealBid(tenderId: string, dto: RevealBidDto) {
    const instance = await this.resolveInstance(tenderId);

    const receipt = await this.blockchain.sendTx(
      instance.revealBid(
        BigInt(dto.value),
        dto.nonce,
        BigInt(dto.technicalScore),
        BigInt(dto.deliveryDays),
      ),
      `TenderInstance.revealBid#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Withdraws the caller's bid (if the contract permits).
   */
  async withdrawBid(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const receipt = await this.blockchain.sendTx(
      instance.withdrawBid(),
      `TenderInstance.withdrawBid#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Reads a single bidder's bid record.
   */
  async getBid(tenderId: string, bidder: string) {
    const instance = await this.resolveInstance(tenderId);
    const bid = await instance.getBid(bidder);
    return { bidder, bid: BidMapper.fromBidStruct(bid) };
  }

  /**
   * @notice Reads a bidder's stored profile on a tender.
   */
  async getBidderProfile(tenderId: string, bidder: string) {
    const instance = await this.resolveInstance(tenderId);
    const profile = await instance.getBidderProfile(bidder);
    return { bidder, profile: BidMapper.fromBidderProfileStruct(profile) };
  }

  /**
   * @notice Returns all bids on a tender as parallel arrays of bidders and bids.
   */
  async getAllBids(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const result = await instance.getAllBids();

    return result.bidders.map((addr, i) => ({
      bidder: addr,
      bid: BidMapper.fromBidStruct(result.bids[i]),
    }));
  }

  /**
   * @notice Resolves a tender id to a connected TenderInstance contract.
   * @dev Centralised so every method shares the same address resolution
   *      and never duplicates lookup logic.
   */
  private async resolveInstance(tenderId: string) {
    const address = await this.tenderService.getTenderAddress(tenderId);
    return this.registry.tenderInstance(address);
  }
}
