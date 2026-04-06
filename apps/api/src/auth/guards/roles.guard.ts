// apps/api/src/auth/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
  const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
  if (!requiredRoles) return true;

  const request = context.switchToHttp().getRequest();
  const userWallet = request.user.wallet;

  const dbUser = await this.prisma.user.findUnique({
    where: { walletAddress: userWallet }
  });

  // Correction ici : Vérifier si dbUser existe avant d'accéder à ses propriétés
  if (!dbUser) {
    return false; // Accès refusé si l'utilisateur n'est pas en base 
  }

  // Maintenant TypeScript sait que dbUser n'est pas null
    return requiredRoles.includes(dbUser.role) && dbUser.hasVerifiedNFT
    }
}