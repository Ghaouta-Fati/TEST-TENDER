// apps/api/src/tenders/tenders.service.ts
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ethers } from 'ethers';

@Injectable()
export class TendersService {
  constructor(private prisma: PrismaService) {}

  async createRealTender(title: string, description: string, ownerId: string) {
    try {
      // 1. Connexion au réseau Hedera Testnet
      const provider = new ethers.JsonRpcProvider("https://testnet.hashio.io/api");
      const operatorKey = process.env.HEDERA_OPERATOR_KEY;
      const factoryAddress = process.env.CONTRACT_TENDER_FACTORY;

      if (!operatorKey || !factoryAddress) {
        throw new Error("Variables d'environnement manquantes pour Hedera.");
      }

      const adminWallet = new ethers.Wallet(operatorKey, provider);

      // 2. L'Interface (ABI) pour parler au contrat de ton ami
      // (Si sa fonction s'appelle différemment de "createTender", il faudra juste changer ce nom)
      const abi = ["function createTender(string title, string description) public returns (address)"];
      const factoryContract = new ethers.Contract(factoryAddress, abi, adminWallet);

      console.log(`⏳ Appel du Smart Contract Factory sur Hedera...`);
      
      // 3. ACTION : La transaction réelle sur la blockchain !
      const tx = await factoryContract.createTender(title, description);
      const receipt = await tx.wait(); // On attend la validation du bloc
      
      console.log(`✅ Offre gravée sur Hedera ! Hash: ${receipt.hash}`);

      // 4. PERSISTANCE : On garde une trace dans notre base de données PostgreSQL
      // Utilisation stricte de ton schéma Prisma
      return await this.prisma.tender.create({
        data: {
          title: title,
          description: description,
          status: 'OPEN',
          ownerId: ownerId, // Lien avec l'utilisateur (Gouvernement)
          deadlineBid: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Délai de 7 jours
          deadlineReveal: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        }
      });

    } catch (error: any) {
      console.error("Erreur Blockchain :", error);
      throw new InternalServerErrorException("Échec de la création de l'offre sur Hedera.");
    }
  }
}