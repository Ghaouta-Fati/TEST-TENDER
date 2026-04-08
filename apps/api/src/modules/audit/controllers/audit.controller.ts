import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../services/audit.service';

@ApiTags('audit')
@Controller('tenders/:tenderId/audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('log')
  @ApiOperation({ summary: 'Read the on-chain audit log of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async log(@Param('tenderId') tenderId: string) {
    const data = await this.auditService.getAuditLog(tenderId);
    return { success: true, data };
  }

  @Get('review')
  @ApiOperation({ summary: 'Read the freeform review log of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async review(@Param('tenderId') tenderId: string) {
    const data = await this.auditService.getReviewLog(tenderId);
    return { success: true, data };
  }

  @Post('listen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Attach event listeners for a tender instance' })
  @ApiParam({ name: 'tenderId', type: String })
  async listen(@Param('tenderId') tenderId: string) {
    await this.auditService.attachInstanceListeners(tenderId);
    return { success: true, data: { tenderId, listening: true } };
  }
}
