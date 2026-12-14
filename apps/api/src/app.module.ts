import { Module } from '@nestjs/common';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { AvisosModule } from './avisos/avisos.module';
import { PushModule } from './push/push.module';
import { EquipeModule } from './equipe/equipe.module';
import { PainelModule } from './painel/painel.module';
import { AuthModule } from './auth/auth.module';
import { CadastroModule } from './cadastro/cadastro.module';
import { CommonModule } from './common/common.module';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { EventosModule } from './eventos/eventos.module';
import { HealthModule } from './health/health.module';
import { SiteModule } from './site/site.module';

@Module({ imports: [ConfigModule, DatabaseModule, CommonModule, HealthModule, SiteModule, AuthModule, EventosModule, CadastroModule, AuditoriaModule, AvisosModule, PushModule, PainelModule, EquipeModule] })
export class AppModule {}
