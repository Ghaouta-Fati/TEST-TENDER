import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { BlockchainModule } from './modules/blockchain/blockchain.module';
import { TenderModule } from './modules/tender/tender.module';
import { BidModule } from './modules/bid/bid.module';
import { EvaluationModule } from './modules/evaluation/evaluation.module';
import { NftModule } from './modules/nft/nft.module';
import { AuditModule } from './modules/audit/audit.module';

/**
 * @notice Root NestJS module wiring all blockchain feature modules together.
 * @dev BlockchainModule is @Global so its provider, signer and contract
 *      registry are visible to every feature module without re-importing.
 */
@Module({
  imports: [
    // ConfigModule.forRoot({ envFilePath: '../../.env', isGlobal: true }),
    ConfigModule.forRoot({ isGlobal: true }),
    BlockchainModule,
    TenderModule,
    BidModule,
    EvaluationModule,
    NftModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
