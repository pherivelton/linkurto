import {
  Module,
  StandardSchemaValidationPipe,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { RefusalLogMiddleware } from './common/refusal-log.middleware.js';
import { envSchema, type Env } from './config/env.js';
import { migrations } from './database/migrations/index.js';
import { LinksModule } from './links/links.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'postgres',
        url: config.get('DATABASE_URL', { infer: true }),
        // Os cliques usam até metade: veja MAX_SAVING, em links.service.ts.
        poolSize: 10,
        // Quanto um pedido espera por uma conexão. Depois, responde 500: sem um
        // prazo, os pedidos se acumulariam sem fim.
        connectTimeoutMS: 3000,
        // Quanto um comando espera outro soltar uma linha, já com a conexão. Sem
        // isto, excluir uma conta grande prenderia as que tentassem mudá-la.
        extra: { lock_timeout: 2000 },
        autoLoadEntities: true,
        // A estrutura do banco muda só por migrations, aplicadas ao iniciar.
        synchronize: false,
        migrations,
        migrationsRun: true,
      }),
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      serviceId: 'backend',
      // Sem chave fica desligado, em vez de avisar a cada início.
      enabled: Boolean(process.env.OBSERVE_APP_KEY),
      // Por padrão, um pedido que falha enviaria o endereço completo do site
      // anterior, e o sistema promete guardar só o domínio.
      http: { capture: false },
    }),
    AuthModule,
    LinksModule,
  ],
  providers: [
    // Valida todo parâmetro que declara um schema, no app e nos testes.
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RefusalLogMiddleware).forRoutes('{*path}');
  }
}
