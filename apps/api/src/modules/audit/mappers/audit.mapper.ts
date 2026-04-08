import { TenderLib } from '../../../contracts/contracts/core/TenderInstance';
import { fromUnixTimestamp } from '../../../common/blockchain/bigint.utils';

export class AuditMapper {
  static fromAuditEvent(e: TenderLib.AuditEventStructOutput) {
    return {
      eventType: e.eventType,
      details: e.details,
      timestamp: fromUnixTimestamp(e.timestamp),
    };
  }
}
