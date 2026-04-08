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
import { BidService } from '../services/bid.service';
import {
  RegisterBidderDto,
  RevealBidDto,
  SubmitCommitDto,
} from '../dto/bid.dto';

@ApiTags('bids')
@Controller('tenders/:tenderId/bids')
export class BidController {
  constructor(private readonly bidService: BidService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a bidder profile on a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  @ApiResponse({ status: 201, description: 'Bidder registered' })
  async register(
    @Param('tenderId') tenderId: string,
    @Body() dto: RegisterBidderDto,
  ) {
    const data = await this.bidService.registerBidder(tenderId, dto);
    return { success: true, data };
  }

  @Post('commit')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a sealed commit bid with escrow' })
  @ApiParam({ name: 'tenderId', type: String })
  async commit(
    @Param('tenderId') tenderId: string,
    @Body() dto: SubmitCommitDto,
  ) {
    const data = await this.bidService.submitCommit(tenderId, dto);
    return { success: true, data };
  }

  @Post('reveal')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reveal a previously committed bid' })
  @ApiParam({ name: 'tenderId', type: String })
  async reveal(@Param('tenderId') tenderId: string, @Body() dto: RevealBidDto) {
    const data = await this.bidService.revealBid(tenderId, dto);
    return { success: true, data };
  }

  @Post('withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw a bid from a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async withdraw(@Param('tenderId') tenderId: string) {
    const data = await this.bidService.withdrawBid(tenderId);
    return { success: true, data };
  }

  @Get()
  @ApiOperation({ summary: 'List all bids on a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  async list(@Param('tenderId') tenderId: string) {
    const data = await this.bidService.getAllBids(tenderId);
    return { success: true, data };
  }

  @Get(':bidder')
  @ApiOperation({ summary: 'Read a single bid by bidder address' })
  @ApiParam({ name: 'tenderId', type: String })
  @ApiParam({ name: 'bidder', type: String })
  async one(
    @Param('tenderId') tenderId: string,
    @Param('bidder') bidder: string,
  ) {
    const data = await this.bidService.getBid(tenderId, bidder);
    return { success: true, data };
  }

  @Get(':bidder/profile')
  @ApiOperation({ summary: 'Read a bidder profile on a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  @ApiParam({ name: 'bidder', type: String })
  async profile(
    @Param('tenderId') tenderId: string,
    @Param('bidder') bidder: string,
  ) {
    const data = await this.bidService.getBidderProfile(tenderId, bidder);
    return { success: true, data };
  }
}
