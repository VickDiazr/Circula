export abstract class StoragePort {
  abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
  abstract delete(key: string): Promise<void>;
  abstract signedUrl(key: string): Promise<string>;
}
