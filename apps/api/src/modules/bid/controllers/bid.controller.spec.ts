import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BidController } from './bid.controller';
import { BidService } from '../services/bid.service';
import {
  RegisterBidderDto,
  RevealBidDto,
  SubmitCommitDto,
} from '../dto/bid.dto';

describe('BidController', () => {
  let controller: BidController;
  let service: jest.Mocked<BidService>;

  beforeEach(async () => {
    const mockService: Partial<jest.Mocked<BidService>> = {
      registerBidder: jest.fn(),
      submitCommit: jest.fn(),
      revealBid: jest.fn(),
      withdrawBid: jest.fn(),
      getAllBids: jest.fn(),
      getBid: jest.fn(),
      getBidderProfile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BidController],
      providers: [{ provide: BidService, useValue: mockService }],
    }).compile();

    controller = module.get(BidController);
    service = module.get(BidService);
  });

  it('registers a bidder', async () => {
    const dto: RegisterBidderDto = {
      companyName: 'Co',
      registrationNumber: 'RC1',
      country: 'MA',
      experienceYears: 5,
      completedProjects: 3,
      registered: true,
    };
    service.registerBidder.mockResolvedValue({ txHash: '0x1', tenderId: '1' });

    const result = await controller.register('1', dto);

    expect(service.registerBidder).toHaveBeenCalledWith('1', dto);
    expect(result.success).toBe(true);
  });

  it('submits a commit', async () => {
    const dto: SubmitCommitDto = {
      commitment: '0x' + 'a'.repeat(64),
      escrowAmount: '1000000000000000000',
    };
    service.submitCommit.mockResolvedValue({ txHash: '0x1', tenderId: '1' });

    const result = await controller.commit('1', dto);

    expect(result.success).toBe(true);
    expect(service.submitCommit).toHaveBeenCalledWith('1', dto);
  });

  it('reveals a bid', async () => {
    const dto: RevealBidDto = {
      value: '500000000000000000',
      nonce: '0x' + 'b'.repeat(64),
      technicalScore: 80,
      deliveryDays: 100,
    };
    service.revealBid.mockResolvedValue({ txHash: '0x2', tenderId: '1' });
    const result = await controller.reveal('1', dto);
    expect(result.success).toBe(true);
  });

  it('lists all bids', async () => {
    service.getAllBids.mockResolvedValue([]);
    const result = await controller.list('1');
    expect(result).toEqual({ success: true, data: [] });
  });

  it('propagates errors from service on commit', async () => {
    service.submitCommit.mockRejectedValue(new BadRequestException('reverted'));
    await expect(
      controller.commit('1', {
        commitment: '0x' + 'a'.repeat(64),
        escrowAmount: '1',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
