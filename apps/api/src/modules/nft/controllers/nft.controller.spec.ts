import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { NftController } from './nft.controller';
import { NftService } from '../services/nft.service';
import { RoleType } from '../dto/nft.dto';

describe('NftController', () => {
  let controller: NftController;
  let service: jest.Mocked<NftService>;

  beforeEach(async () => {
    const mockService: Partial<jest.Mocked<NftService>> = {
      mint: jest.fn(),
      revoke: jest.fn(),
      hasRole: jest.fn(),
      tokenOf: jest.fn(),
      tokenURI: jest.fn(),
      ownerOf: jest.fn(),
      totalMinted: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NftController],
      providers: [{ provide: NftService, useValue: mockService }],
    }).compile();

    controller = module.get(NftController);
    service = module.get(NftService);
  });

  it('mints an NFT', async () => {
    service.mint.mockResolvedValue({
      txHash: '0x1',
      role: RoleType.AUDITOR,
      to: '0xabc',
    });

    const result = await controller.mint({
      role: RoleType.AUDITOR,
      to: '0xabc',
    });

    expect(service.mint).toHaveBeenCalledWith(RoleType.AUDITOR, '0xabc');
    expect(result.success).toBe(true);
  });

  it('checks hasRole', async () => {
    service.hasRole.mockResolvedValue(true);
    const result = await controller.hasRole(RoleType.BIDDER, '0xabc');
    expect(result).toEqual({ success: true, data: true });
  });

  it('returns tokenOf', async () => {
    service.tokenOf.mockResolvedValue('42');
    const result = await controller.tokenOf(RoleType.ADMIN, '0xdef');
    expect(result.data).toBe('42');
  });

  it('propagates revert errors on revoke', async () => {
    service.revoke.mockRejectedValue(new BadRequestException('not authorised'));
    await expect(
      controller.revoke({ role: RoleType.ADMIN, from: '0xabc' }),
    ).rejects.toThrow(BadRequestException);
  });
});
