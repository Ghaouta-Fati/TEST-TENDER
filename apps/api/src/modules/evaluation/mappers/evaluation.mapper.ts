import { TenderLib } from '../../../contracts/contracts/core/TenderInstance';
import { BidMapper } from '../../bid/mappers/bid.mapper';

export class EvaluationMapper {
  static fromRankingEntry(entry: TenderLib.RankingEntryStructOutput) {
    return {
      bidder: entry.bidder,
      finalScore: Number(entry.finalScore),
      bidValue: entry.bidValue.toString(),
      rank: Number(entry.rank),
    };
  }

  static fromWinnerTuple(input: {
    _winner: string;
    winningBid: TenderLib.BidStructOutput;
    _winningNFTId: bigint;
  }) {
    return {
      winner: input._winner,
      winningBid: BidMapper.fromBidStruct(input.winningBid),
      winningNFTId: input._winningNFTId.toString(),
    };
  }
}
