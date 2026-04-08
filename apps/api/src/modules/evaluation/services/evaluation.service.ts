import { Injectable, Logger } from '@nestjs/common';
import { ContractRegistryService } from '../../blockchain/services/contract-registry.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { TenderService } from '../../tender/services/tender.service';
import { FinaliseInstanceDto } from '../dto/evaluation.dto';
import { EvaluationMapper } from '../mappers/evaluation.mapper';

/**
 * @notice Business logic for the tender lifecycle phases that follow bidding:
 *         opening, closing, evaluation, ranking and winner selection.
 */
@Injectable()
export class EvaluationService {
  private readonly logger = new Logger(EvaluationService.name);

  constructor(
    private readonly registry: ContractRegistryService,
    private readonly blockchain: BlockchainService,
    private readonly tenderService: TenderService,
  ) {}

  /**
   * @notice Opens a tender for bidding.
   */
  async openTender(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const receipt = await this.blockchain.sendTx(
      instance.openTender(),
      `TenderInstance.openTender#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Closes the bid commit phase of a tender.
   */
  async closeTender(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const receipt = await this.blockchain.sendTx(
      instance.closeTender(),
      `TenderInstance.closeTender#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Starts the evaluation phase after the reveal window.
   */
  async startEvaluation(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const receipt = await this.blockchain.sendTx(
      instance.startEvaluation(),
      `TenderInstance.startEvaluation#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Finalises a tender and mints the winning Gov NFT.
   */
  async finaliseInstance(tenderId: string, dto: FinaliseInstanceDto) {
    const instance = await this.resolveInstance(tenderId);
    const receipt = await this.blockchain.sendTx(
      instance.finalise(BigInt(dto.winningNFTId)),
      `TenderInstance.finalise#${tenderId}`,
    );
    return { txHash: receipt.hash, tenderId };
  }

  /**
   * @notice Returns the published ranking of a tender.
   */
  async getRanking(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const ranking = await instance.getRanking();
    return ranking.map((entry) => EvaluationMapper.fromRankingEntry(entry));
  }

  /**
   * @notice Returns the winner of a finalised tender.
   */
  async getWinner(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const result = await instance.getWinner();
    return EvaluationMapper.fromWinnerTuple(result);
  }

  /**
   * @notice Reads the current numeric status of a tender instance.
   */
  async getStatus(tenderId: string) {
    const instance = await this.resolveInstance(tenderId);
    const status = await instance.status();
    return { tenderId, status: Number(status) };
  }

  private async resolveInstance(tenderId: string) {
    const address = await this.tenderService.getTenderAddress(tenderId);
    return this.registry.tenderInstance(address);
  }
}
