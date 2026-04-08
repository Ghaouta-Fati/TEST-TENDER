import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { TenderInstance } from '../../../contracts';
import { ContractRegistryService } from '../../blockchain/services/contract-registry.service';
import { TenderService } from '../../tender/services/tender.service';
import { AuditMapper } from '../mappers/audit.mapper';

/**
 * @notice Read access to on-chain audit logs and live event listeners.
 * @dev On startup the service binds listeners to the TenderFactory for new
 *      tender creation events, and exposes per-instance listener attachment
 *      for downstream consumers (websocket gateways, message queues, etc.).
 */
@Injectable()
export class AuditService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuditService.name);
  private readonly attachedInstances = new Set<string>();

  constructor(
    private readonly registry: ContractRegistryService,
    private readonly tenderService: TenderService,
  ) {}

  async onModuleInit() {
    await this.attachFactoryListeners();
  }

  async onModuleDestroy() {
    const factory = this.registry.tenderFactory();
    await factory.removeAllListeners();
  }

  /**
   * @notice Reads the on-chain audit log for a tender.
   */
  async getAuditLog(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const log = await instance.getAuditLog();
    return log.map((entry) => AuditMapper.fromAuditEvent(entry));
  }

  /**
   * @notice Reads the freeform review log string for a tender.
   */
  async getReviewLog(tenderId: string): Promise<string> {
    const instance = await this.resolveInstance(tenderId);
    return instance.reviewLog();
  }

  /**
   * @notice Attaches structured-log listeners to a single TenderInstance.
   * @dev Idempotent: each instance address is only wired once.
   */
  async attachInstanceListeners(tenderId: string) {
    const address = await this.tenderService.getTenderAddress(tenderId);
    if (this.attachedInstances.has(address)) return;

    const instance = this.registry.tenderInstance(address);
    this.bindBidEvents(instance, tenderId);
    this.bindLifecycleEvents(instance, tenderId);

    this.attachedInstances.add(address);
    this.logger.log(
      `Listeners attached to TenderInstance#${tenderId} @ ${address}`,
    );
  }

  /**
   * @notice Wires the factory-level listeners for tender creation/finalisation.
   */
  private async attachFactoryListeners() {
    const factory = this.registry.tenderFactory();

    await factory.on(factory.filters.TenderCreated(), (...args) => {
      const [tenderId, instance, owner, title] = args;
      this.logger.log(
        `[TenderCreated] id=${tenderId} owner=${owner} instance=${instance} title=${title}`,
      );
    });

    await factory.on(factory.filters.TenderFinalised(), (...args) => {
      const [tenderId, instance, winner, nftId] = args;
      this.logger.log(
        `[TenderFinalised] id=${tenderId} winner=${winner} nftId=${nftId} instance=${instance}`,
      );
    });
  }

  /**
   * @notice Wires bid-related event listeners on a TenderInstance.
   */
  private bindBidEvents(instance: TenderInstance, tenderId: string) {
    void instance.on(instance.filters.BidCommitted(), (...args) => {
      const [, bidder, escrow] = args;
      this.logger.log(
        `[BidCommitted#${tenderId}] bidder=${bidder} escrow=${escrow}`,
      );
    });

    void instance.on(instance.filters.BidRevealed(), (...args) => {
      const [, bidder, value, technicalScore] = args;
      this.logger.log(
        `[BidRevealed#${tenderId}] bidder=${bidder} value=${value} score=${technicalScore}`,
      );
    });

    void instance.on(instance.filters.BidWithdrawn(), (...args) => {
      const [, bidder] = args;
      this.logger.log(`[BidWithdrawn#${tenderId}] bidder=${bidder}`);
    });

    void instance.on(instance.filters.BidInvalidated(), (...args) => {
      const [, bidder, reason] = args;
      this.logger.warn(
        `[BidInvalidated#${tenderId}] bidder=${bidder} reason=${reason}`,
      );
    });
  }

  /**
   * @notice Wires lifecycle event listeners on a TenderInstance.
   */
  private bindLifecycleEvents(instance: TenderInstance, tenderId: string) {
    void instance.on(instance.filters.TenderOpened(), () => {
      this.logger.log(`[TenderOpened#${tenderId}]`);
    });

    void instance.on(instance.filters.TenderClosed(), (...args) => {
      const [, , totalBids] = args;
      this.logger.log(`[TenderClosed#${tenderId}] totalBids=${totalBids}`);
    });

    void instance.on(instance.filters.RevealPhaseStarted(), () => {
      this.logger.log(`[RevealPhaseStarted#${tenderId}]`);
    });

    void instance.on(instance.filters.RankingPublished(), (...args) => {
      const [, count] = args;
      this.logger.log(`[RankingPublished#${tenderId}] participants=${count}`);
    });

    void instance.on(instance.filters.WinnerSelected(), (...args) => {
      const [, winner, finalScore, bidValue] = args;
      this.logger.log(
        `[WinnerSelected#${tenderId}] winner=${winner} score=${finalScore} value=${bidValue}`,
      );
    });

    void instance.on(instance.filters.TenderCancelled(), (...args) => {
      const [, reason] = args;
      this.logger.warn(`[TenderCancelled#${tenderId}] reason=${reason}`);
    });
  }

  private async resolveInstance(tenderId: string) {
    const address = await this.tenderService.getTenderAddress(tenderId);
    return this.registry.tenderInstance(address);
  }
}
