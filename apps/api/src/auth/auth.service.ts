import { Injectable, UnauthorizedException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { HederaService } from '../hedera/hedera.service';
import { UserRole } from '@prisma/client';
import { ethers } from 'ethers';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  private readonly ADMIN_WHITELIST = (process.env.ADMIN_WHITELIST || '').toLowerCase()
    .replace(/["']/g, "") 
    .split(',')
    .map(address => address.trim());

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private hederaService: HederaService,
  ) {}

  async getNonce(walletAddress: string) {
    const address = walletAddress.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { walletAddress: address } });
    const nonce = `Bienvenue sur Industrace.\nSignez ce message pour confirmer votre identité Web3.\nCode : ${crypto.randomUUID()}`;

    if (user) {
      await this.prisma.user.update({ where: { id: user.id }, data: { nonce } });
    }
    return { nonce, needsOnboarding: !user };
  }

  async verifySignature(walletAddress: string, signature: string, providedNonce?: string) {
    const address = walletAddress.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { walletAddress: address } });
    const messageToVerify = user?.nonce || providedNonce;

    if (!messageToVerify) throw new BadRequestException("Aucun nonce à vérifier.");

    try {
      const recoveredAddress = ethers.verifyMessage(messageToVerify, signature);
      if (recoveredAddress.toLowerCase() !== address) throw new UnauthorizedException("Signature invalide.");
    } catch (error) {
      throw new UnauthorizedException("Échec de vérification cryptographique.");
    }

    if (user) {
      await this.prisma.user.update({ where: { id: user.id }, data: { nonce: null } });
      return { needsOnboarding: false, accessToken: this.generateToken(user), user };
    }
    return { needsOnboarding: true, verifiedNonce: messageToVerify };
  }

  /**
   * ✅ MÉTHODE RENOMMÉE : 'onboard' pour correspondre au Controller
   */
  async onboard(dto: { 
    walletAddress: string; 
    role: string; 
    displayName: string; 
    signature: string; 
    nonce: string; 
    email: string 
  }) {
    const address = dto.walletAddress.toLowerCase();

    await this.verifySignature(address, dto.signature, dto.nonce);
    
    if (dto.role === 'ADMIN' && !this.ADMIN_WHITELIST.includes(address)) {
      throw new ForbiddenException("Accès Admin refusé.");
    }

    let txHash = "NOT_MINTED";
    try {
      // ✅ Utilisation du Smart Contract pour le Minting
      txHash = await this.hederaService.executeMintContract(address, dto.role);
    } catch (e: any) { // 👈 CORRECTION : on ajoute ': any' pour autoriser '.message'
      console.error("❌ Échec du Minting via Smart Contract:", e.message);
      throw new BadRequestException("Impossible de générer votre badge NFT sur Hedera.");
    }

    try {
      const newUser = await this.prisma.user.upsert({
        where: { walletAddress: address },
        update: {
          displayName: dto.displayName,
          email: dto.email,
          role: dto.role as UserRole,
          htsTokenId: txHash,
          hasVerifiedNFT: true,
          status: 'APPROVED',
        },
        create: {
          walletAddress: address,
          displayName: dto.displayName,
          email: dto.email,
          role: dto.role as UserRole,
          htsTokenId: txHash,
          hasVerifiedNFT: true,
          status: 'APPROVED', 
        },
      });

      return {
        success: true,
        accessToken: this.generateToken(newUser),
        user: newUser
      };
    } catch (error) {
      throw new BadRequestException("Erreur lors de la création du profil.");
    }
  }

  private generateToken(user: any) {
    return this.jwtService.sign({
      sub: user.id,
      walletAddress: user.walletAddress,
      role: user.role,
    });
  }
}