import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadConfig } from './config/config.js';
import { configureApp } from './setup.js';

async function bootstrap() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = loadConfig();
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app);
  await app.listen(config.port, '0.0.0.0');
  new Logger('Circula').log(`API lista en http://localhost:${config.port}/api/v1 (documentación en /api/docs)`);
}

bootstrap().catch((error: unknown) => {
  new Logger('Circula').error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
