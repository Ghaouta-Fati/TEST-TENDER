import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { BaseRoleNFT } from '../../../contracts';
import { ContractRegistryService } from '../../blockchain/services/contract-registry.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { RoleType } from '../dto/nft.dto';

/**
 * @notice Business logic for the role-NFT contracts (Admin, Auditor, Bidder, Gov).
 * @dev All four contracts share the BaseRoleNFT interface so a single
 *      polymorphic service can serve them via a role -> contract resolver.
 */
@Injectable()
export class NftService {
  private readonly logger = new Logger(NftService.name);

  constructor(
    private readonly registry: ContractRegistryService,
    private readonly blockchain: BlockchainService,
  ) {}

  /**
   * @notice Mints a role NFT to an address.
   * @param role The role type (admin/auditor/bidder/gov).
   * @param to The recipient address.
   */
  async mint(role: RoleType, to: string) {
    const contract = this.resolveContract(role);
    const receipt = await this.blockchain.sendTx(
      contract.mint(to),
      `${role}NFT.mint`,
    );
    return { txHash: receipt.hash, role, to };
  }

  /**
   * @notice Revokes a role NFT from an address.
   */
  async revoke(role: RoleType, from: string) {
    const contract = this.resolveContract(role);
    const receipt = await this.blockchain.sendTx(
      contract.revoke(from),
      `${role}NFT.revoke`,
    );
    return { txHash: receipt.hash, role, from };
  }

  /**
   * @notice Checks whether an address holds a given role NFT.
   */
  async hasRole(role: RoleType, account: string): Promise<boolean> {
    const contract = this.resolveContract(role);
    return contract.hasRole(account);
  }

  /**
   * @notice Returns the owned token id for an account on a given role.
   */
  async tokenOf(role: RoleType, account: string): Promise<string> {
    const contract = this.resolveContract(role);
    const tokenId = await contract.tokenOf(account);
    return tokenId.toString();
  }

  /**
   * @notice Returns the token URI metadata for a given role NFT id.
   */
  async tokenURI(role: RoleType, tokenId: string): Promise<string> {
    const contract = this.resolveContract(role);
    return contract.tokenURI(BigInt(tokenId));
  }

  /**
   * @notice Returns the total number of NFTs minted for a role.
   */
  async totalMinted(role: RoleType): Promise<string> {
    const contract = this.resolveContract(role);
    const total = await contract.totalMinted();
    return total.toString();
  }

  /**
   * @notice Returns the on-chain owner of a given role NFT id.
   */
  async ownerOf(role: RoleType, tokenId: string): Promise<string> {
    const contract = this.resolveContract(role);
    return contract.ownerOf(BigInt(tokenId));
  }

  /**
   * @notice Maps a RoleType to the underlying typed contract instance.
   * @dev All four NFT contracts conform to BaseRoleNFT, so we narrow them
   *      to the shared interface for a uniform call site.
   */
  private resolveContract(role: RoleType): BaseRoleNFT {
    switch (role) {
      case RoleType.ADMIN:
        return this.registry.adminNFT() as unknown as BaseRoleNFT;
      case RoleType.AUDITOR:
        return this.registry.auditorNFT() as unknown as BaseRoleNFT;
      case RoleType.BIDDER:
        return this.registry.bidderNFT() as unknown as BaseRoleNFT;
      case RoleType.GOV:
        return this.registry.govNFT() as unknown as BaseRoleNFT;
      default:
        throw new BadRequestException(`Unknown role: ${String(role)}`);
    }
  }
}
