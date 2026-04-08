import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { EvaluationService } from '../services/evaluation.service';
import { FinaliseInstanceDto } from '../dto/evaluation.dto';

@ApiTags('evaluation')
@Controller('tenders/:tenderId/lifecycle')
export class EvaluationController {
  constructor(private readonly service: EvaluationService) {}

  @Post('open')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Open a tender for bidding' })
  @ApiParam({ name: 'tenderId', type: String })
  @ApiResponse({ status: 200, description: 'Tender opened' })
  async open(@Param('tenderId') tenderId: string) {
    return { success: true, data: await this.service.openTender(tenderId) };
  }

  @Post('close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close the commit phase of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async close(@Param('tenderId') tenderId: string) {
    return { success: true, data: await this.service.closeTender(tenderId) };
  }

  @Post('start-evaluation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start the evaluation phase of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async startEvaluation(@Param('tenderId') tenderId: string) {
    return {
      success: true,
      data: await this.service.startEvaluation(tenderId),
    };
  }

  @Post('finalise')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finalise a tender and mint the Gov NFT' })
  @ApiParam({ name: 'tenderId', type: String })
  async finalise(
    @Param('tenderId') tenderId: string,
    @Body() dto: FinaliseInstanceDto,
  ) {
    return {
      success: true,
      data: await this.service.finaliseInstance(tenderId, dto),
    };
  }

  @Get('status')
  @ApiOperation({ summary: 'Read the current numeric status of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async status(@Param('tenderId') tenderId: string) {
    return { success: true, data: await this.service.getStatus(tenderId) };
  }

  @Get('ranking')
  @ApiOperation({ summary: 'Read the published ranking of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async ranking(@Param('tenderId') tenderId: string) {
    return { success: true, data: await this.service.getRanking(tenderId) };
  }

  @Get('winner')
  @ApiOperation({ summary: 'Read the winner of a finalised tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async winner(@Param('tenderId') tenderId: string) {
    return { success: true, data: await this.service.getWinner(tenderId) };
  }
}
