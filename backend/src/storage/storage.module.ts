import { DynamicModule, Global, Module } from '@nestjs/common';
import { join } from 'node:path';
import { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { DevFilesController } from './dev-files.controller.js';
import { ImagesService } from './images.service.js';
import { LocalStorageDriver } from './local-storage.driver.js';
import { MemoryStorageDriver } from './memory-storage.driver.js';
import { R2StorageDriver } from './r2-storage.driver.js';
import { StoragePort } from './storage.port.js';

@Global()
@Module({})
export class StorageModule {
  static register(): DynamicModule {
    const local = (process.env['STORAGE_DRIVER']?.trim() || 'local') === 'local';
    return {
      module: StorageModule,
      controllers: local ? [DevFilesController] : [],
      providers: [
        {
          provide: StoragePort,
          inject: [APP_CONFIG],
          useFactory: (config: AppConfig): StoragePort => {
            switch (config.storageDriver) {
              case 'r2':
                return new R2StorageDriver(config.r2AccountId, config.r2AccessKeyId, config.r2SecretAccessKey, config.r2Bucket, config.signedUrlTtlMinutes);
              case 'memory':
                return new MemoryStorageDriver(config.signedUrlTtlMinutes);
              default:
                return new LocalStorageDriver(join(process.cwd(), '.storage'), config.jwtSecret, config.publicBaseUrl, config.signedUrlTtlMinutes);
            }
          },
        },
        ImagesService,
      ],
      exports: [StoragePort, ImagesService],
    };
  }
}
