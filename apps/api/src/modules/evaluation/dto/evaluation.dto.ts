import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class FinaliseInstanceDto {
  @ApiProperty({ example: '1', description: 'Token id of the winning Gov NFT' })
  @IsString()
  @Matches(/^\d+$/)
  winningNFTId!: string;
}
