import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ImagesService } from './images.service.js';
import { LocalStorageDriver } from './local-storage.driver.js';
import { MemoryStorageDriver } from './memory-storage.driver.js';

describe('LocalStorageDriver', () => {
  let root: string;
  let storage: LocalStorageDriver;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'circula-'));
    storage = new LocalStorageDriver(root, 'secreto', 'http://localhost:8080', 15);
  });

  afterEach(() => rm(root, { recursive: true, force: true }));

  it('guarda, firma, verifica y borra', async () => {
    await storage.put('avatars/1/a.png', Buffer.from('datos'), 'image/png');
    const url = new URL(await storage.signedUrl('avatars/1/a.png'));
    expect(url.pathname).toBe('/api/v1/dev-files/avatars/1/a.png');
    const expires = Number(url.searchParams.get('expires'));
    const sig = url.searchParams.get('sig') ?? '';
    expect(storage.verify('avatars/1/a.png', expires, sig)).toBe(true);
    expect(storage.verify('avatars/1/b.png', expires, sig)).toBe(false);
    expect(storage.verify('avatars/1/a.png', expires + 1, sig)).toBe(false);
    expect((await storage.read('avatars/1/a.png'))?.contentType).toBe('image/png');
    await storage.delete('avatars/1/a.png');
    expect(await storage.read('avatars/1/a.png')).toBeNull();
  });

  it('rechaza URLs vencidas y rutas fuera de la carpeta', async () => {
    const past = Date.now() - 1000;
    const url = new URL(await storage.signedUrl('x/y.jpg'));
    expect(storage.verify('x/y.jpg', past, url.searchParams.get('sig') ?? '')).toBe(false);
    await expect(storage.put('../escape.jpg', Buffer.from('x'), 'image/jpeg')).rejects.toThrow();
  });
});

describe('MemoryStorageDriver', () => {
  it('guarda y borra objetos', async () => {
    const storage = new MemoryStorageDriver(15);
    await storage.put('listings/1/a.jpg', Buffer.from('x'), 'image/jpeg');
    expect(storage.objects.has('listings/1/a.jpg')).toBe(true);
    expect(await storage.signedUrl('listings/1/a.jpg')).toContain('listings/1/a.jpg');
    await storage.delete('listings/1/a.jpg');
    expect(storage.objects.size).toBe(0);
  });
});

describe('ImagesService', () => {
  const images = new ImagesService();
  const base = () => sharp({ create: { width: 40, height: 20, channels: 3, background: '#ff0000' } });

  it('recodifica un JPEG sin metadatos EXIF y respeta la orientación', async () => {
    const original = await base().jpeg().withMetadata({ orientation: 6 }).withExif({ IFD0: { Copyright: 'secreto' } }).toBuffer();
    const before = await sharp(original).metadata();
    expect(before.exif).toBeDefined();
    expect(before.orientation).toBe(6);

    const processed = await images.process(original);
    const metadata = await sharp(processed.buffer).metadata();
    expect(processed).toMatchObject({ extension: 'jpg', contentType: 'image/jpeg' });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
    expect([metadata.width, metadata.height]).toEqual([20, 40]);
  });

  it('acepta PNG y rechaza otros formatos o archivos que no son imágenes', async () => {
    expect((await images.process(await base().png().toBuffer())).extension).toBe('png');
    await expect(images.process(await base().webp().toBuffer())).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(images.process(Buffer.from('no soy una imagen'))).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('rechaza imágenes de más de 1 MB', async () => {
    await expect(images.process(Buffer.alloc(1024 * 1024 + 1))).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('arma las llaves con carpeta, id y uuid', () => {
    expect(images.keyFor('listings', 7, 'jpg')).toMatch(/^listings\/7\/[0-9a-f-]{36}\.jpg$/);
    expect(images.keyFor('avatars', 3, 'png')).toMatch(/^avatars\/3\//);
  });
});
