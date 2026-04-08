import { TenderLib } from '../../../contracts/contracts/core/TenderFactory';
import {
  toUnixTimestamp,
  fromUnixTimestamp,
} from '../../../common/blockchain/bigint.utils';
import { TenderCriteriaDto, TenderMetadataDto } from '../dto/create-tender.dto';

/**
 * @notice Pure mapping helpers between REST DTOs and TypeChain structs.
 * @dev No I/O. Keep this file free of NestJS decorators.
 */
export class TenderMapper {
  static toMetadataStruct(
    dto: TenderMetadataDto,
  ): TenderLib.TenderMetadataStruct {
    return {
      title: dto.title,
      ownerName: dto.ownerName,
      country: dto.country,
      city: dto.city,
      description: dto.description,
      ipfsCid: dto.ipfsCid,
      deadlineBid: toUnixTimestamp(dto.deadlineBid),
      deadlineReveal: toUnixTimestamp(dto.deadlineReveal),
    };
  }

  static toCriteriaStruct(
    dto: TenderCriteriaDto,
  ): TenderLib.TenderCriteriaStruct {
    return {
      maxBudget: BigInt(dto.maxBudget),
      minExperienceYears: BigInt(dto.minExperienceYears),
      requiredProjects: BigInt(dto.requiredProjects),
      technicalScoreWeight: BigInt(dto.technicalScoreWeight),
      financialScoreWeight: BigInt(dto.financialScoreWeight),
      deliveryTimeWeight: BigInt(dto.deliveryTimeWeight),
      maxDeliveryDays: BigInt(dto.maxDeliveryDays),
    };
  }

  static fromMetadataStruct(s: TenderLib.TenderMetadataStructOutput) {
    return {
      title: s.title,
      ownerName: s.ownerName,
      country: s.country,
      city: s.city,
      description: s.description,
      ipfsCid: s.ipfsCid,
      deadlineBid: fromUnixTimestamp(s.deadlineBid),
      deadlineReveal: fromUnixTimestamp(s.deadlineReveal),
    };
  }

  static fromCriteriaStruct(s: TenderLib.TenderCriteriaStructOutput) {
    return {
      maxBudget: s.maxBudget.toString(),
      minExperienceYears: Number(s.minExperienceYears),
      requiredProjects: Number(s.requiredProjects),
      technicalScoreWeight: Number(s.technicalScoreWeight),
      financialScoreWeight: Number(s.financialScoreWeight),
      deliveryTimeWeight: Number(s.deliveryTimeWeight),
      maxDeliveryDays: Number(s.maxDeliveryDays),
    };
  }
}

export const TENDER_STATUS = {
  0: 'DRAFT',
  1: 'OPEN',
  2: 'CLOSED',
  3: 'EVALUATION',
  4: 'FINALISED',
  5: 'CANCELLED',
} as const;

export function tenderStatusLabel(status: bigint | number): string {
  const key = Number(status) as keyof typeof TENDER_STATUS;
  return TENDER_STATUS[key] ?? 'UNKNOWN';
}
