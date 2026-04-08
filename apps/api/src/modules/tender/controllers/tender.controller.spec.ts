import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TenderController } from './tender.controller';
import { TenderService } from '../services/tender.service';
import { CreateTenderDto } from '../dto/create-tender.dto';

describe('TenderController', () => {
  let controller: TenderController;
  let service: jest.Mocked<TenderService>;

  const sampleDto: CreateTenderDto = {
    metadata: {
      title: 'Test tender',
      ownerName: 'Gov',
      country: 'MA',
      city: 'Casa',
      description: 'desc',
      ipfsCid: 'cid',
      deadlineBid: '2026-06-01T00:00:00.000Z',
      deadlineReveal: '2026-06-15T00:00:00.000Z',
    },
    criteria: {
      maxBudget: '1000000000000000000',
      minExperienceYears: 5,
      requiredProjects: 3,
      technicalScoreWeight: 40,
      financialScoreWeight: 40,
      deliveryTimeWeight: 20,
      maxDeliveryDays: 365,
    },
  };

  beforeEach(async () => {
    const mockService: Partial<jest.Mocked<TenderService>> = {
      createTender: jest.fn(),
      getAllTenderIds: jest.fn(),
      getTenderPage: jest.fn(),
      totalTenders: jest.fn(),
      getTendersByOwner: jest.fn(),
      getTenderDetails: jest.fn(),
      getTenderAddress: jest.fn(),
      finaliseFromFactory: jest.fn(),
      cancelTender: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TenderController],
      providers: [{ provide: TenderService, useValue: mockService }],
    }).compile();

    controller = module.get(TenderController);
    service = module.get(TenderService);
  });

  describe('create', () => {
    it('returns success envelope on creation', async () => {
      service.createTender.mockResolvedValue({
        txHash: '0xabc',
        tenderId: '1',
        instance: '0xdef',
      });

      const result = await controller.create(sampleDto);

      expect(service.createTender).toHaveBeenCalledWith(sampleDto);
      expect(result).toEqual({
        success: true,
        data: { txHash: '0xabc', tenderId: '1', instance: '0xdef' },
      });
    });

    it('propagates BadRequestException from service', async () => {
      service.createTender.mockRejectedValue(
        new BadRequestException('reverted'),
      );
      await expect(controller.create(sampleDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findOne', () => {
    it('returns tender details', async () => {
      const details = {
        tenderId: '1',
        address: '0xinst',
        metadata: {} as never,
        criteria: {} as never,
        status: 'OPEN',
        owner: '0xown',
        bidCount: 0,
      };
      service.getTenderDetails.mockResolvedValue(details);

      const result = await controller.findOne('1');

      expect(result).toEqual({ success: true, data: details });
    });

    it('throws NotFound when service throws', async () => {
      service.getTenderDetails.mockRejectedValue(new NotFoundException());
      await expect(controller.findOne('999')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('returns ids', async () => {
      service.getAllTenderIds.mockResolvedValue(['1', '2']);
      const result = await controller.findAll();
      expect(result).toEqual({ success: true, data: ['1', '2'] });
    });
  });

  describe('cancel', () => {
    it('cancels via service', async () => {
      service.cancelTender.mockResolvedValue({ txHash: '0x1', tenderId: '1' });
      const result = await controller.cancel('1');
      expect(result.success).toBe(true);
      expect(service.cancelTender).toHaveBeenCalledWith('1');
    });
  });
});
