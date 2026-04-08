import { Injectable } from '@nestjs/common';
import {
  TenderFactory,
  TenderFactory__factory,
  TenderInstance,
  TenderInstance__factory,
  AdminNFT,
  AdminNFT__factory,
  AuditorNFT,
  AuditorNFT__factory,
  BidderNFT,
  BidderNFT__factory,
  GovNFT,
  GovNFT__factory,
} from '../../../contracts';
import { BlockchainService } from './blockchain.service';

/**
 * @notice Returns strongly-typed TypeChain contract instances bound to the
 *         shared signer.
 * @dev Caches singletons for fixed addresses (factory, NFTs) and exposes a
 *      helper for per-tender clones connected by address.
 */
@Injectable()
export class ContractRegistryService {
  private _factory?: TenderFactory;
  private _adminNFT?: AdminNFT;
  private _auditorNFT?: AuditorNFT;
  private _bidderNFT?: BidderNFT;
  private _govNFT?: GovNFT;

  constructor(private readonly blockchain: BlockchainService) {}

  tenderFactory(): TenderFactory {
    if (!this._factory) {
      this._factory = TenderFactory__factory.connect(
        this.blockchain.config.contracts.tenderFactory,
        this.blockchain.signer,
      );
    }
    return this._factory;
  }

  /**
   * @notice Connects to a per-tender clone instance by address.
   * @param address The deployed TenderInstance proxy address.
   */
  tenderInstance(address: string): TenderInstance {
    return TenderInstance__factory.connect(address, this.blockchain.signer);
  }

  adminNFT(): AdminNFT {
    if (!this._adminNFT) {
      this._adminNFT = AdminNFT__factory.connect(
        this.blockchain.config.contracts.adminNFT,
        this.blockchain.signer,
      );
    }
    return this._adminNFT;
  }

  auditorNFT(): AuditorNFT {
    if (!this._auditorNFT) {
      this._auditorNFT = AuditorNFT__factory.connect(
        this.blockchain.config.contracts.auditorNFT,
        this.blockchain.signer,
      );
    }
    return this._auditorNFT;
  }

  bidderNFT(): BidderNFT {
    if (!this._bidderNFT) {
      this._bidderNFT = BidderNFT__factory.connect(
        this.blockchain.config.contracts.bidderNFT,
        this.blockchain.signer,
      );
    }
    return this._bidderNFT;
  }

  govNFT(): GovNFT {
    if (!this._govNFT) {
      this._govNFT = GovNFT__factory.connect(
        this.blockchain.config.contracts.govNFT,
        this.blockchain.signer,
      );
    }
    return this._govNFT;
  }
}
