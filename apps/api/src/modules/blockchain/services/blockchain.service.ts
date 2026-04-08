import {
  Injectable,
  Logger,
  OnModuleInit,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  JsonRpcProvider,
  Wallet,
  ContractTransactionResponse,
  ContractTransactionReceipt,
  isError,
} from 'ethers';
import { BlockchainConfig } from '../config/blockchain.config';

/**
 * @notice Shared blockchain access layer.
 * @dev Owns the singleton JsonRpcProvider and signer Wallet used by all
 *      contract-facing services. Never instantiate ethers Provider/Signer
 *      anywhere else in the codebase.
 */
@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);

  private _provider!: JsonRpcProvider;
  private _signer!: Wallet;
  private _config!: BlockchainConfig;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this._config =
      this.configService.getOrThrow<BlockchainConfig>('blockchain');
    this.assertConfig(this._config);

    this._provider = new JsonRpcProvider(
      this._config.rpcUrl,
      this._config.chainId,
      {
        batchMaxCount: 1,
      },
    );
    this._signer = new Wallet(this._config.privateKey, this._provider);

    this.logger.log(
      `Blockchain initialised | chainId=${this._config.chainId} signer=${this._signer.address}`,
    );
  }

  get provider(): JsonRpcProvider {
    return this._provider;
  }

  get signer(): Wallet {
    return this._signer;
  }

  get config(): BlockchainConfig {
    return this._config;
  }

  /**
   * @notice Awaits a transaction and returns its receipt.
   * @dev Normalises blockchain errors into NestJS HTTP exceptions.
   * @param txPromise Pending contract call returning a transaction response.
   * @param label Human-readable label for structured logs.
   */
  async sendTx(
    txPromise: Promise<ContractTransactionResponse>,
    label: string,
  ): Promise<ContractTransactionReceipt> {
    try {
      const tx = await txPromise;
      this.logger.log(`[${label}] tx submitted hash=${tx.hash}`);

      const receipt = await tx.wait(this._config.confirmations);
      if (!receipt) {
        throw new InternalServerErrorException(
          `[${label}] receipt unavailable`,
        );
      }

      this.logger.log(
        `[${label}] mined block=${receipt.blockNumber} status=${receipt.status} gas=${receipt.gasUsed}`,
      );
      return receipt;
    } catch (err) {
      this.handleEthersError(err, label);
    }
  }

  /**
   * @notice Translates raw ethers errors into NestJS HTTP exceptions.
   * @dev Always throws — return type is `never`.
   */
  private handleEthersError(err: unknown, label: string): never {
    this.logger.error(`[${label}] tx failed`, err as Error);

    if (isError(err, 'CALL_EXCEPTION')) {
      const reason = err.reason ?? err.shortMessage ?? 'contract reverted';
      throw new BadRequestException(`[${label}] ${reason}`);
    }
    if (isError(err, 'INSUFFICIENT_FUNDS')) {
      throw new BadRequestException(
        `[${label}] insufficient funds for transaction`,
      );
    }
    if (
      isError(err, 'NONCE_EXPIRED') ||
      isError(err, 'REPLACEMENT_UNDERPRICED')
    ) {
      throw new InternalServerErrorException(
        `[${label}] nonce/replacement issue`,
      );
    }

    const message =
      err instanceof Error ? err.message : 'unknown blockchain error';
    throw new InternalServerErrorException(`[${label}] ${message}`);
  }

  private assertConfig(cfg: BlockchainConfig): void {
    if (!cfg.rpcUrl) throw new Error('HEDERA_RPC_URL is required');
    if (!cfg.privateKey) throw new Error('PRIVATE_KEY is required');
    if (!cfg.contracts.tenderFactory) {
      throw new Error('CONTRACT_TENDER_FACTORY is required');
    }
  }
}
