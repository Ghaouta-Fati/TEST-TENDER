import { Module } from '@nestjs/common';
import { TenderController } from './controllers/tender.controller';
import { TenderService } from './services/tender.service';

@Module({
  controllers: [TenderController],
  providers: [TenderService],
  exports: [TenderService],
})
export class TenderModule {}
