// apps/api/src/tenders/tenders.controller.ts
import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SetMetadata } from '@nestjs/common';
import { TendersService } from './tenders.service';

export class CreateTenderDto {
  title!: string;
  description!: string;
}

@Controller('tenders')
export class TendersController {
  // On injecte le service qu'on vient de créer
  constructor(private readonly tendersService: TendersService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @SetMetadata('roles', ['GOVERNMENT']) // Poka-Yoke : Réservé au gouvernement !
  async createTender(@Body() body: CreateTenderDto, @Request() req: any) {
    const ownerId = req.user.sub; // Récupéré de manière sécurisée via le JWT
    
    // On lance la vraie transaction
    const newTender = await this.tendersService.createRealTender(
      body.title, 
      body.description, 
      ownerId
    );

    return { 
      message: "Appel d'offres publié officiellement sur Hedera et PostgreSQL !", 
      tender: newTender 
    };
  }
}