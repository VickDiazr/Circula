import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { StoragePort } from './storage.port.js';

const CONTENT_TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

export class LocalStorageDriver extends StoragePort {
  constructor(
    private readonly root: string,
    private readonly secret: string,
    private readonly publicBaseUrl: string,
    private readonly ttlMinutes: number,
  ) {
    super();
  }

  private pathFor(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(resolve(this.root) + sep)) throw new Error('Llave de almacenamiento inválida');
    return path;
  }

  private sign(key: string, expires: number): string {
    return createHmac('sha256', this.secret).update(`${key}.${expires}`).digest('hex');
  }

  async put(key: string, body: Buffer, _contentType?: string): Promise<void> {
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  async signedUrl(key: string): Promise<string> {
    const expires = Date.now() + this.ttlMinutes * 60_000;
    const query = new URLSearchParams({ expires: String(expires), sig: this.sign(key, expires) });
    return `${this.publicBaseUrl}/api/v1/dev-files/${key}?${query.toString()}`;
  }

  verify(key: string, expires: number, signature: string): boolean {
    if (!Number.isFinite(expires) || expires < Date.now()) return false;
    const expected = Buffer.from(this.sign(key, expires));
    const received = Buffer.from(signature);
    return expected.length === received.length && timingSafeEqual(expected, received);
  }

  async read(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    try {
      return { body: await readFile(this.pathFor(key)), contentType: CONTENT_TYPES[extname(key).toLowerCase()] ?? 'application/octet-stream' };
    } catch {
      return null;
    }
  }
}
