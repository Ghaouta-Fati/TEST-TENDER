import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  Max,
  IsISO8601,
  ValidateNested,
  IsEthereumAddress,
} from 'class-validator';

export class TenderMetadataDto {
  @ApiProperty({ example: 'School building construction' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ example: 'Ministry of Education' })
  @IsString()
  @IsNotEmpty()
  ownerName!: string;

  @ApiProperty({ example: 'Morocco' })
  @IsString()
  @IsNotEmpty()
  country!: string;

  @ApiProperty({ example: 'Casablanca' })
  @IsString()
  @IsNotEmpty()
  city!: string;

  @ApiProperty({ example: 'Construction of a 12-classroom primary school.' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({
    example: 'bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi',
  })
  @IsString()
  @IsNotEmpty()
  ipfsCid!: string;

  @ApiProperty({ example: '2026-06-01T00:00:00.000Z' })
  @IsISO8601()
  deadlineBid!: string;

  @ApiProperty({ example: '2026-06-15T00:00:00.000Z' })
  @IsISO8601()
  deadlineReveal!: string;
}

export class TenderCriteriaDto {
  @ApiProperty({
    example: '1000000000000000000000',
    description: 'Max budget in wei',
  })
  @IsString()
  @IsNotEmpty()
  maxBudget!: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(0)
  minExperienceYears!: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(0)
  requiredProjects!: number;

  @ApiProperty({ example: 40, description: 'Weight % for technical score' })
  @IsInt()
  @Min(0)
  @Max(100)
  technicalScoreWeight!: number;

  @ApiProperty({ example: 40 })
  @IsInt()
  @Min(0)
  @Max(100)
  financialScoreWeight!: number;

  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(0)
  @Max(100)
  deliveryTimeWeight!: number;

  @ApiProperty({ example: 365 })
  @IsInt()
  @Min(1)
  maxDeliveryDays!: number;
}

export class CreateTenderDto {
  @ApiProperty({ type: TenderMetadataDto })
  @ValidateNested()
  @Type(() => TenderMetadataDto)
  metadata!: TenderMetadataDto;

  @ApiProperty({ type: TenderCriteriaDto })
  @ValidateNested()
  @Type(() => TenderCriteriaDto)
  criteria!: TenderCriteriaDto;
}

export class FinaliseTenderDto {
  @ApiProperty({
    example:
      'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi',
  })
  @IsString()
  @IsNotEmpty()
  metadataUri!: string;
}

export class TendersByOwnerDto {
  @ApiProperty({ example: '0x1234567890123456789012345678901234567890' })
  @IsEthereumAddress()
  owner!: string;
}
