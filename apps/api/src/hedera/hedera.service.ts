import { Injectable, OnModuleInit, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';

@Injectable()
export class HederaService implements OnModuleInit {
  private readonly logger = new Logger(HederaService.name);
  private provider: ethers.JsonRpcProvider;
  private adminWallet!: ethers.Wallet;

  constructor(private configService: ConfigService) {
    this.provider = new ethers.JsonRpcProvider(
      this.configService.get<string>('HEDERA_RPC_URL') || "https://testnet.hashio.io/api"
    );
  }

  onModuleInit() {
    const rawKey = this.configService.get<string>('HEDERA_OPERATOR_KEY');
    if (!rawKey) throw new Error("❌ HEDERA_OPERATOR_KEY manquante.");

    const cleanKey = rawKey.trim().replace(/["']/g, "").startsWith("0x") 
                     ? rawKey.trim().replace(/["']/g, "") 
                     : "0x" + rawKey.trim().replace(/["']/g, "");

    try {
      this.adminWallet = new ethers.Wallet(cleanKey, this.provider);
      this.logger.log("✅ Hedera Service : Wallet Admin initialisé.");
    } catch (error) {
      this.logger.error("❌ Clé ECDSA invalide.");
      throw error;
    }
  }

  async executeMintContract(userAddress: string, role: string): Promise<string> {
    const contractAddress = this.getContractAddressByRole(role);
    if (!contractAddress) {
      throw new InternalServerErrorException(`Badge non configuré pour le rôle : ${role}`);
    }

    const abi = ["function mint(address to) public returns (uint256)"];
    const contract = new ethers.Contract(contractAddress, abi, this.adminWallet);

    try {
      // Optionnel : Estimation du gaz pour Hedera
      const tx = await contract.mint(userAddress, { gasLimit: 300000 });
      const receipt = await tx.wait();
      
      return receipt.hash;
    } catch (error: any) {
      this.logger.error(`Erreur Minting: ${error.message}`);
      throw new InternalServerErrorException("Échec de la transaction Blockchain");
    }
  }

  /**
   * VÉRIFICATION : L'utilisateur possède-t-il le badge NFT ?
   * Utilisé lors de la connexion pour valider l'accès.
   */
  async checkUserNftRole(userAddress: string, role: string): Promise<boolean> {
    const contractAddress = this.getContractAddressByRole(role);
    if (!contractAddress) return false;

    const abi = ["function balanceOf(address owner) view returns (uint256)"];
    const contract = new ethers.Contract(contractAddress, abi, this.provider);

    try {
      const balance = await contract.balanceOf(userAddress);
      // Si la balance est > 0, l'utilisateur possède le badge
      return Number(balance) > 0;
    } catch (error) {
      console.warn(`Impossible de vérifier le badge pour ${userAddress}`);
      return false;
    }
  }

  /**
   * UTILITAIRE : Mapping des contrats par rôle
   * Basé sur tes adresses de déploiement.
   */
  private getContractAddressByRole(role: string): string | undefined {
    const rolesMap: Record<string, string | undefined> = {
      'GOVERNMENT': process.env.CONTRACT_GOV_NFT,
      'BIDDER': process.env.CONTRACT_BIDDER_NFT,
      'AUDITOR': process.env.CONTRACT_AUDITOR_NFT,
      'ADMIN': process.env.CONTRACT_ADMIN_NFT,
    };

    return rolesMap[role];
  }
}