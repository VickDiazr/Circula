import { StoragePort } from './storage.port.js';

export class MemoryStorageDriver extends StoragePort {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  constructor(private readonly ttlMinutes: number) {
    super();
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  async signedUrl(key: string): Promise<string> {
    return `memory://${key}?expires=${Date.now() + this.ttlMinutes * 60_000}`;
  }
}
