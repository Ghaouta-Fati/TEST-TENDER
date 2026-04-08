import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { TenderService } from '../services/tender.service';
import { CreateTenderDto, FinaliseTenderDto } from '../dto/create-tender.dto';

@ApiTags('tenders')
@Controller('tenders')
export class TenderController {
  constructor(private readonly tenderService: TenderService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new tender on-chain' })
  @ApiResponse({ status: 201, description: 'Tender created successfully' })
  @ApiResponse({
    status: 400,
    description: 'Invalid payload or contract revert',
  })
  async create(@Body() dto: CreateTenderDto) {
    const data = await this.tenderService.createTender(dto);
    return { success: true, data };
  }

  @Get()
  @ApiOperation({ summary: 'List all tender ids tracked by the factory' })
  @ApiResponse({ status: 200, description: 'List returned' })
  async findAll() {
    const data = await this.tenderService.getAllTenderIds();
    return { success: true, data };
  }

  @Get('paginated')
  @ApiOperation({ summary: 'Paginate tender ids and clone addresses' })
  @ApiQuery({ name: 'offset', type: Number, required: true })
  @ApiQuery({ name: 'limit', type: Number, required: true })
  @ApiResponse({ status: 200, description: 'Page returned' })
  async paginate(
    @Query('offset') offset: string,
    @Query('limit') limit: string,
  ) {
    const data = await this.tenderService.getTenderPage(
      Number(offset),
      Number(limit),
    );
    return { success: true, data };
  }

  @Get('total')
  @ApiOperation({ summary: 'Total number of tenders ever created' })
  async total() {
    const data = await this.tenderService.totalTenders();
    return { success: true, data };
  }

  @Get('owner/:address')
  @ApiOperation({ summary: 'List tenders created by a given owner address' })
  @ApiParam({ name: 'address', type: String })
  async byOwner(@Param('address') address: string) {
    const data = await this.tenderService.getTendersByOwner(address);
    return { success: true, data };
  }

  @Get(':tenderId')
  @ApiOperation({ summary: 'Read full on-chain details of a tender' })
  @ApiParam({ name: 'tenderId', type: String })
  @ApiResponse({ status: 200, description: 'Tender details returned' })
  @ApiResponse({ status: 404, description: 'Tender not found' })
  async findOne(@Param('tenderId') tenderId: string) {
    const data = await this.tenderService.getTenderDetails(tenderId);
    return { success: true, data };
  }

  @Get(':tenderId/address')
  @ApiOperation({ summary: 'Resolve the clone address for a tender id' })
  @ApiParam({ name: 'tenderId', type: String })
  async address(@Param('tenderId') tenderId: string) {
    const data = await this.tenderService.getTenderAddress(tenderId);
    return { success: true, data };
  }

  @Post(':tenderId/finalise')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finalise a tender via the factory' })
  async finalise(
    @Param('tenderId') tenderId: string,
    @Body() dto: FinaliseTenderDto,
  ) {
    const data = await this.tenderService.finaliseFromFactory(tenderId, dto);
    return { success: true, data };
  }

  @Post(':tenderId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a tender via its clone instance' })
  async cancel(@Param('tenderId') tenderId: string) {
    const data = await this.tenderService.cancelTender(tenderId);
    return { success: true, data };
  }
}
