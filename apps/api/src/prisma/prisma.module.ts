import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // Permet d'utiliser Prisma partout sans l'importer dans chaque module
@Module({
  providers: [PrismaService],
  exports: [PrismaService], // On l'exporte pour les autres
})
export class PrismaModule {}