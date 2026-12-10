import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import { Errors } from '../common/app-error.js';

export const MAX_IMAGE_BYTES = 1024 * 1024;

export type ImageFolder = 'listings' | 'reports' | 'avatars';

export interface ProcessedImage {
  buffer: Buffer;
  extension: 'jpg' | 'png';
  contentType: 'image/jpeg' | 'image/png';
}

export const imageUploadOptions = (maxFiles: number) => ({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: maxFiles },
});

@Injectable()
export class ImagesService {
  async process(input: Buffer): Promise<ProcessedImage> {
    if (input.length > MAX_IMAGE_BYTES) throw Errors.validation('Cada imagen puede pesar como máximo 1 MB.');
    let format: string | undefined;
    try {
      format = (await sharp(input).metadata()).format;
    } catch {
      throw Errors.validation('El archivo no es una imagen válida. Usa JPEG o PNG.');
    }
    if (format !== 'jpeg' && format !== 'png') throw Errors.validation('Solo se aceptan imágenes JPEG o PNG.');

    const pipeline = sharp(input).rotate();
    if (format === 'png') {
      return { buffer: await pipeline.png().toBuffer(), extension: 'png', contentType: 'image/png' };
    }
    return { buffer: await pipeline.jpeg().toBuffer(), extension: 'jpg', contentType: 'image/jpeg' };
  }

  keyFor(folder: ImageFolder, id: number, extension: string): string {
    return `${folder}/${id}/${randomUUID()}.${extension}`;
  }
}
