// apps/api/src/tenders/tenders.module.ts
import { Module } from '@nestjs/common';
import { TendersController } from './tenders.controller';
import { TendersService } from './tenders.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [TendersController],
  providers: [TendersService, PrismaService],
})
export class TendersModule {}