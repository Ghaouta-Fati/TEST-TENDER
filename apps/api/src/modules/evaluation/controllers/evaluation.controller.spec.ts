import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { EvaluationController } from './evaluation.controller';
import { EvaluationService } from '../services/evaluation.service';

describe('EvaluationController', () => {
  let controller: EvaluationController;
  let service: jest.Mocked<EvaluationService>;

  beforeEach(async () => {
    const mockService: Partial<jest.Mocked<EvaluationService>> = {
      openTender: jest.fn(),
      closeTender: jest.fn(),
      startEvaluation: jest.fn(),
      finaliseInstance: jest.fn(),
      getRanking: jest.fn(),
      getWinner: jest.fn(),
      getStatus: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EvaluationController],
      providers: [{ provide: EvaluationService, useValue: mockService }],
    }).compile();

    controller = module.get(EvaluationController);
    service = module.get(EvaluationService);
  });

  it('opens a tender', async () => {
    service.openTender.mockResolvedValue({ txHash: '0x1', tenderId: '1' });
    const result = await controller.open('1');
    expect(result.success).toBe(true);
    expect(service.openTender).toHaveBeenCalledWith('1');
  });

  it('closes a tender', async () => {
    service.closeTender.mockResolvedValue({ txHash: '0x2', tenderId: '1' });
    const result = await controller.close('1');
    expect(result.success).toBe(true);
  });

  it('finalises a tender with a winning NFT id', async () => {
    service.finaliseInstance.mockResolvedValue({
      txHash: '0x3',
      tenderId: '1',
    });
    const result = await controller.finalise('1', { winningNFTId: '7' });
    expect(service.finaliseInstance).toHaveBeenCalledWith('1', {
      winningNFTId: '7',
    });
    expect(result.success).toBe(true);
  });

  it('returns ranking from service', async () => {
    service.getRanking.mockResolvedValue([
      { bidder: '0xa', finalScore: 90, bidValue: '1', rank: 1 },
    ]);
    const result = await controller.ranking('1');
    expect(result.data).toHaveLength(1);
  });

  it('propagates contract revert errors', async () => {
    service.startEvaluation.mockRejectedValue(
      new BadRequestException('not ready'),
    );
    await expect(controller.startEvaluation('1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
