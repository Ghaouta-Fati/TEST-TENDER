// apps/api/src/auth/auth.controller.ts

import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from '../auth.service';

// 🛡️ DTO (Data Transfer Object) : Définit la structure exacte attendue
export class OnboardDto {
  walletAddress!: string;
  signature!: string;
  role!: string;
  displayName!: string;
  email!: string;
  nonce!: string; // Ajouté pour la vérification cryptographique
}


