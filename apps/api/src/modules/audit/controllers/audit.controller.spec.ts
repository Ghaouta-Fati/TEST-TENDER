import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from '../services/audit.service';

describe('AuditController', () => {
  let controller: AuditController;
  let service: jest.Mocked<AuditService>;

  beforeEach(async () => {
    const mockService: Partial<jest.Mocked<AuditService>> = {
      getAuditLog: jest.fn(),
      getReviewLog: jest.fn(),
      attachInstanceListeners: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [{ provide: AuditService, useValue: mockService }],
    }).compile();

    controller = module.get(AuditController);
    service = module.get(AuditService);
  });

  it('returns audit log entries', async () => {
    service.getAuditLog.mockResolvedValue([
      {
        eventType: 'BidCommitted',
        details: '0xabc',
        timestamp: '2026-01-01T00:00:00.000Z',
      },
    ]);
    const result = await controller.log('1');
    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
  });

  it('returns review log string', async () => {
    service.getReviewLog.mockResolvedValue('reviewed by auditor 0xabc');
    const result = await controller.review('1');
    expect(result.data).toBe('reviewed by auditor 0xabc');
  });

  it('attaches listeners on demand', async () => {
    service.attachInstanceListeners.mockResolvedValue(undefined);
    const result = await controller.listen('1');
    expect(service.attachInstanceListeners).toHaveBeenCalledWith('1');
    expect(result).toEqual({
      success: true,
      data: { tenderId: '1', listening: true },
    });
  });

  it('propagates errors from service', async () => {
    service.getAuditLog.mockRejectedValue(new Error('rpc down'));
    await expect(controller.log('1')).rejects.toThrow('rpc down');
  });
});
