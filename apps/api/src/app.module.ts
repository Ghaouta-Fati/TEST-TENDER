// app.module.ts modifié
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { TendersModule } from './tenders/tenders.module';
import { HederaService } from './hedera/hedera.service'; // Importation
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }), 
    AuthModule, 
    TendersModule
  ],
  controllers: [AppController],
  providers: [AppService, HederaService], // Ajout ici
  exports: [HederaService], // Export pour les autres modules (Auth)
})
export class AppModule {}