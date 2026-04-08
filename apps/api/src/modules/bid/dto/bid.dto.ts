import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  IsBoolean,
  IsEthereumAddress,
  Matches,
} from 'class-validator';

export class RegisterBidderDto {
  @ApiProperty({ example: 'BuildCo SARL' })
  @IsString()
  @IsNotEmpty()
  companyName!: string;

  @ApiProperty({ example: 'RC-123456' })
  @IsString()
  @IsNotEmpty()
  registrationNumber!: string;

  @ApiProperty({ example: 'Morocco' })
  @IsString()
  @IsNotEmpty()
  country!: string;

  @ApiProperty({ example: 8 })
  @IsInt()
  @Min(0)
  experienceYears!: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(0)
  completedProjects!: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  registered!: boolean;
}

export class SubmitCommitDto {
  @ApiProperty({
    example: '0xabc...',
    description: '32-byte keccak256 hash of (bidValue, nonce)',
  })
  @IsString()
  @Matches(/^0x[0-9a-fA-F]{64}$/, {
    message: 'commitment must be a 32-byte hex string',
  })
  commitment!: string;

  @ApiProperty({
    example: '1000000000000000000',
    description: 'Escrow value sent with the commit, in wei',
  })
  @IsString()
  @Matches(/^\d+$/)
  escrowAmount!: string;
}

export class RevealBidDto {
  @ApiProperty({
    example: '500000000000000000',
    description: 'Revealed bid value in wei',
  })
  @IsString()
  @Matches(/^\d+$/)
  value!: string;

  @ApiProperty({
    example: '0x...',
    description: '32-byte nonce used at commit time',
  })
  @IsString()
  @Matches(/^0x[0-9a-fA-F]{64}$/)
  nonce!: string;

  @ApiProperty({ example: 85 })
  @IsInt()
  @Min(0)
  technicalScore!: number;

  @ApiProperty({ example: 120 })
  @IsInt()
  @Min(1)
  deliveryDays!: number;
}

export class BidderAddressParamDto {
  @ApiProperty({ example: '0x1234567890123456789012345678901234567890' })
  @IsEthereumAddress()
  bidder!: string;
}
