import { Controller, Post, Body, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('nonce')
  async getNonce(@Body('walletAddress') walletAddress: string) {
    if (!walletAddress) throw new BadRequestException("L'adresse est requise.");
    return this.authService.getNonce(walletAddress);
  }

  @Post('verify')
  async verifySignature(@Body() dto: { walletAddress: string; signature: string; nonce?: string }) {
    return this.authService.verifySignature(dto.walletAddress, dto.signature, dto.nonce);
  }

  @Post('onboard')
async onboard(@Body() body: any) {
  // ✅ Poka-Yoke : On regroupe tout dans UN SEUL objet (le DTO)
  // Cela règle l'erreur "Expected 1 arguments, but got 4"
  return this.authService.onboard({
    walletAddress: body.walletAddress,
    signature: body.signature,
    role: body.role,
    displayName: body.displayName || "Utilisateur Industrace",
    email: body.email || "",
    nonce: body.nonce
  });
}
}