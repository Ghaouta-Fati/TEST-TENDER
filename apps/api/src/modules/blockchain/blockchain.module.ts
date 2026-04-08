import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BlockchainService } from './services/blockchain.service';
import { ContractRegistryService } from './services/contract-registry.service';
import blockchainConfig from './config/blockchain.config';

/**
 * @notice Global module exposing blockchain provider, signer and contract
 *         registry to every feature module.
 * @dev Marked @Global so feature modules need not re-import it.
 */
@Global()
@Module({
  imports: [ConfigModule.forFeature(blockchainConfig)],
  providers: [BlockchainService, ContractRegistryService],
  exports: [BlockchainService, ContractRegistryService],
})
export class BlockchainModule {}
