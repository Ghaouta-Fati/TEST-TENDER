import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventLog } from 'ethers';
import { ContractRegistryService } from '../../blockchain/services/contract-registry.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { CreateTenderDto, FinaliseTenderDto } from '../dto/create-tender.dto';
import { TenderMapper, tenderStatusLabel } from '../mappers/tender.mapper';

/**
 * @notice Business logic for tender creation, listing and lifecycle root
 *         operations exposed via the TenderFactory contract.
 */
@Injectable()
export class TenderService {
  private readonly logger = new Logger(TenderService.name);

  constructor(
    private readonly registry: ContractRegistryService,
    private readonly blockchain: BlockchainService,
  ) {}

  /**
   * @notice Creates a new tender on-chain via the TenderFactory.
   * @dev Calls TenderFactory.createTender; parses the TenderCreated event to
   *      return the new id and clone address.
   * @param dto Validated tender creation payload.
   * @returns Transaction hash, on-chain tender id and clone instance address.
   */
  async createTender(dto: CreateTenderDto) {
    const factory = this.registry.tenderFactory();
    const metadata = TenderMapper.toMetadataStruct(dto.metadata);
    const criteria = TenderMapper.toCriteriaStruct(dto.criteria);

    const receipt = await this.blockchain.sendTx(
      factory.createTender(metadata, criteria),
      'TenderFactory.createTender',
    );

    const event = this.findEvent(receipt, factory, 'TenderCreated');
    const tenderId = (event.args[0] as bigint).toString();
    const instance = event.args[1] as string;

    return {
      txHash: receipt.hash,
      tenderId,
      instance,
    };
  }

  /**
   * @notice Finalises a tender from the factory level.
   * @dev Forwards to TenderFactory.finaliseTender(id, metadataUri).
   */
  async finaliseFromFactory(tenderId: string, dto: FinaliseTenderDto) {
    const factory = this.registry.tenderFactory();
    const receipt = await this.blockchain.sendTx(
      factory.finaliseTender(BigInt(tenderId), dto.metadataUri),
      'TenderFactory.finaliseTender',
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Returns all tender ids tracked by the factory.
   */
  async getAllTenderIds(): Promise<string[]> {
    const ids = await this.registry.tenderFactory().getAllTenderIds();
    return ids.map((id) => id.toString());
  }

  /**
   * @notice Paginates tender ids and their clone addresses.
   * @param offset Zero-based starting index.
   * @param limit Page size.
   */
  async getTenderPage(offset: number, limit: number) {
    const result = await this.registry
      .tenderFactory()
      .getTenderPage(BigInt(offset), BigInt(limit));

    return result.ids.map((id, i) => ({
      tenderId: id.toString(),
      address: result.addresses[i],
    }));
  }

  /**
   * @notice Returns the clone address of a single tender.
   */
  async getTenderAddress(tenderId: string): Promise<string> {
    const address = await this.registry
      .tenderFactory()
      .getTenderAddress(BigInt(tenderId));

    if (!address || address === '0x0000000000000000000000000000000000000000') {
      throw new NotFoundException(`Tender ${tenderId} not found`);
    }
    return address;
  }

  /**
   * @notice Returns all tender ids owned by a given address.
   */
  async getTendersByOwner(owner: string): Promise<string[]> {
    const ids = await this.registry.tenderFactory().getTendersByOwner(owner);
    return ids.map((id) => id.toString());
  }

  /**
   * @notice Returns the total number of tenders ever created.
   */
  async totalTenders(): Promise<string> {
    const total = await this.registry.tenderFactory().totalTenders();
    return total.toString();
  }

  /**
   * @notice Reads full on-chain details for a single tender clone.
   * @dev Resolves the clone address from the factory then calls
   *      TenderInstance.getTenderDetails().
   */
  async getTenderDetails(tenderId: string) {
    const address = await this.getTenderAddress(tenderId);
    const instance = this.registry.tenderInstance(address);
    const details = await instance.getTenderDetails();

    return {
      tenderId,
      address,
      metadata: TenderMapper.fromMetadataStruct(details.outMetadata),
      criteria: TenderMapper.fromCriteriaStruct(details.outCriteria),
      status: tenderStatusLabel(details.outStatus),
      owner: details.outOwner,
      bidCount: Number(details.outBidCount),
    };
  }

  /**
   * @notice Cancels a tender via its clone instance.
   */
  async cancelTender(tenderId: string) {
    const address = await this.getTenderAddress(tenderId);
    const instance = this.registry.tenderInstance(address);
    const receipt = await this.blockchain.sendTx(
      instance.cancelTender(),
      `TenderInstance.cancelTender#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Locates a typed event log inside a receipt.
   * @dev Used to extract structured args from contract events.
   */
  private findEvent(
    receipt: { logs: readonly unknown[] },
    contract: { interface: { parseLog: (l: unknown) => unknown } },
    name: string,
  ): EventLog {
    const found = (receipt.logs as EventLog[]).find((log) => {
      try {
        return log.fragment?.name === name;
      } catch {
        return false;
      }
    });
    if (!found) {
      throw new NotFoundException(`Event ${name} not found in receipt`);
    }
    return found;
  }
}
