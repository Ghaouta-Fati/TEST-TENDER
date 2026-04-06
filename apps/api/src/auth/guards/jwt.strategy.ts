// apps/api/src/auth/strategies/jwt.strategy.ts
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      // On extrait le token de l'en-tête "Authorization: Bearer <token>"
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'fallback_secret_pour_le_dev',
    });
  }

  // Cette fonction est appelée automatiquement si le token est valide
  async validate(payload: any) {
    // Les données retournées ici seront injectées dans "request.user"
    return { sub: payload.sub, wallet: payload.walletAddress, role: payload.role };
  }
}