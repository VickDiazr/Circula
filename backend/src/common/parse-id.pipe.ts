import { Injectable, PipeTransform } from '@nestjs/common';
import { Errors } from './app-error.js';

@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^\d{1,10}$/.test(value)) throw Errors.notFound();
    const id = Number(value);
    if (id < 1 || id > 2_147_483_647) throw Errors.notFound();
    return id;
  }
}
