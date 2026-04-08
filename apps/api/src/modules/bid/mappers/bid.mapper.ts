import { TenderLib } from '../../../contracts/contracts/core/TenderInstance';
import { fromUnixTimestamp } from '../../../common/blockchain/bigint.utils';
import { RegisterBidderDto } from '../dto/bid.dto';

export const BID_STATUS = {
  0: 'NONE',
  1: 'COMMITTED',
  2: 'REVEALED',
  3: 'INVALIDATED',
  4: 'WITHDRAWN',
  5: 'WINNER',
} as const;

export function bidStatusLabel(status: bigint | number): string {
  const key = Number(status) as keyof typeof BID_STATUS;
  return BID_STATUS[key] ?? 'UNKNOWN';
}

export class BidMapper {
  static toBidderProfileStruct(
    dto: RegisterBidderDto,
  ): TenderLib.BidderProfileStruct {
    return {
      companyName: dto.companyName,
      registrationNumber: dto.registrationNumber,
      country: dto.country,
      experienceYears: BigInt(dto.experienceYears),
      completedProjects: BigInt(dto.completedProjects),
      registered: dto.registered,
    };
  }

  static fromBidderProfileStruct(s: TenderLib.BidderProfileStructOutput) {
    return {
      companyName: s.companyName,
      registrationNumber: s.registrationNumber,
      country: s.country,
      experienceYears: Number(s.experienceYears),
      completedProjects: Number(s.completedProjects),
      registered: s.registered,
    };
  }

  static fromBidStruct(s: TenderLib.BidStructOutput) {
    return {
      commitment: s.commitment,
      revealedValue: s.revealedValue.toString(),
      nonce: s.nonce,
      status: bidStatusLabel(s.status),
      committedAt: s.committedAt > 0n ? fromUnixTimestamp(s.committedAt) : null,
      revealedAt: s.revealedAt > 0n ? fromUnixTimestamp(s.revealedAt) : null,
      escrowAmount: s.escrowAmount.toString(),
      technicalScore: Number(s.technicalScore),
      deliveryDays: Number(s.deliveryDays),
      finalScore: Number(s.finalScore),
      rank: Number(s.rank),
    };
  }
}
