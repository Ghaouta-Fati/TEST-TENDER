import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { NftService } from '../services/nft.service';
import { MintRoleDto, RevokeRoleDto, RoleType } from '../dto/nft.dto';

@ApiTags('nfts')
@Controller('nfts')
export class NftController {
  constructor(private readonly nftService: NftService) {}

  @Post('mint')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Mint a role NFT to an address' })
  async mint(@Body() dto: MintRoleDto) {
    const data = await this.nftService.mint(dto.role, dto.to);
    return { success: true, data };
  }

  @Post('revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a role NFT from an address' })
  async revoke(@Body() dto: RevokeRoleDto) {
    const data = await this.nftService.revoke(dto.role, dto.from);
    return { success: true, data };
  }

  @Get(':role/has')
  @ApiOperation({ summary: 'Check if an account holds a role' })
  @ApiParam({ name: 'role', enum: RoleType })
  @ApiQuery({ name: 'account', type: String })
  async hasRole(
    @Param('role') role: RoleType,
    @Query('account') account: string,
  ) {
    const data = await this.nftService.hasRole(role, account);
    return { success: true, data };
  }

  @Get(':role/token-of')
  @ApiOperation({ summary: 'Get the token id owned by an account for a role' })
  @ApiParam({ name: 'role', enum: RoleType })
  @ApiQuery({ name: 'account', type: String })
  async tokenOf(
    @Param('role') role: RoleType,
    @Query('account') account: string,
  ) {
    const data = await this.nftService.tokenOf(role, account);
    return { success: true, data };
  }

  @Get(':role/token-uri/:tokenId')
  @ApiOperation({ summary: 'Get token URI metadata for a role NFT id' })
  @ApiParam({ name: 'role', enum: RoleType })
  @ApiParam({ name: 'tokenId', type: String })
  async tokenURI(
    @Param('role') role: RoleType,
    @Param('tokenId') tokenId: string,
  ) {
    const data = await this.nftService.tokenURI(role, tokenId);
    return { success: true, data };
  }

  @Get(':role/owner-of/:tokenId')
  @ApiOperation({ summary: 'Get the owner of a role NFT id' })
  @ApiParam({ name: 'role', enum: RoleType })
  @ApiParam({ name: 'tokenId', type: String })
  async ownerOf(
    @Param('role') role: RoleType,
    @Param('tokenId') tokenId: string,
  ) {
    const data = await this.nftService.ownerOf(role, tokenId);
    return { success: true, data };
  }

  @Get(':role/total-minted')
  @ApiOperation({ summary: 'Get the total minted NFTs for a role' })
  @ApiParam({ name: 'role', enum: RoleType })
  async totalMinted(@Param('role') role: RoleType) {
    const data = await this.nftService.totalMinted(role);
    return { success: true, data };
  }
}
