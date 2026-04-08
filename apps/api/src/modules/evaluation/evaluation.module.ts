import { Module } from '@nestjs/common';
import { EvaluationController } from './controllers/evaluation.controller';
import { EvaluationService } from './services/evaluation.service';
import { TenderModule } from '../tender/tender.module';

@Module({
  imports: [TenderModule],
  controllers: [EvaluationController],
  providers: [EvaluationService],
  exports: [EvaluationService],
})
export class EvaluationModule {}
