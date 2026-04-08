import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsEthereumAddress } from 'class-validator';

export enum RoleType {
  ADMIN = 'admin',
  AUDITOR = 'auditor',
  BIDDER = 'bidder',
  GOV = 'gov',
}

export class MintRoleDto {
  @ApiProperty({ enum: RoleType, example: RoleType.AUDITOR })
  @IsEnum(RoleType)
  role!: RoleType;

  @ApiProperty({ example: '0x1234567890123456789012345678901234567890' })
  @IsEthereumAddress()
  to!: string;
}

export class RevokeRoleDto {
  @ApiProperty({ enum: RoleType, example: RoleType.AUDITOR })
  @IsEnum(RoleType)
  role!: RoleType;

  @ApiProperty({ example: '0x1234567890123456789012345678901234567890' })
  @IsEthereumAddress()
  from!: string;
}

export class HasRoleQueryDto {
  @ApiProperty({ enum: RoleType, example: RoleType.AUDITOR })
  @IsEnum(RoleType)
  role!: RoleType;

  @ApiProperty({ example: '0x1234567890123456789012345678901234567890' })
  @IsEthereumAddress()
  account!: string;
}
