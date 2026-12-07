import { Controller, Get, Inject, Param, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { Errors } from '../common/app-error.js';
import { Public } from '../common/public.decorator.js';
import { LocalStorageDriver } from './local-storage.driver.js';
import { StoragePort } from './storage.port.js';

@ApiExcludeController()
@Public()
@Controller('dev-files')
export class DevFilesController {
  constructor(@Inject(StoragePort) private readonly storage: StoragePort) {}

  @Get('*key')
  async serve(@Param('key') parts: string[] | string, @Query('expires') expires: string, @Query('sig') sig: string, @Res() response: Response) {
    if (!(this.storage instanceof LocalStorageDriver)) throw Errors.notFound();
    const key = Array.isArray(parts) ? parts.join('/') : parts;
    if (!this.storage.verify(key, Number(expires), sig ?? '')) throw Errors.forbidden('La URL firmada no es válida o venció.');
    const file = await this.storage.read(key);
    if (!file) throw Errors.notFound();
    response.type(file.contentType).send(file.body);
  }
}
