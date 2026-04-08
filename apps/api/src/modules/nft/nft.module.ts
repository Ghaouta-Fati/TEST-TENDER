import { Module } from '@nestjs/common';
import { NftController } from './controllers/nft.controller';
import { NftService } from './services/nft.service';

@Module({
  controllers: [NftController],
  providers: [NftService],
  exports: [NftService],
})
export class NftModule {}
