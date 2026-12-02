// Deja una foto lista para enviar: JPEG, <= 1 MB y sin metadatos EXIF (ni GPS).
// Volver a codificar la imagen descarta el EXIF original.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { MAX_BYTES_FOTO } from '@/api/config';
import { Foto } from '@/api/tipos';

// Intentos de tamaño (lado mayor) y calidad, de mejor a peor
export const INTENTOS = [
  { lado: 1600, calidad: 0.75 },
  { lado: 1280, calidad: 0.6 },
  { lado: 1024, calidad: 0.45 },
];

export const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'];

type Original = { uri: string; width: number; height: number; mimeType?: string | null };

// Tamaño en bytes de un archivo local (0 si no se pudo leer)
async function pesoDe(uri: string) {
  try {
    return (await (await fetch(uri)).blob()).size;
  } catch {
    return 0;
  }
}

// Redimensiona solo si el lado mayor pasa el límite
export function nuevoTamano(ancho: number, alto: number, lado: number) {
  if (Math.max(ancho, alto) <= lado) return null;
  return ancho >= alto ? { width: lado } : { height: lado };
}

export async function prepararFoto(original: Original, numero: number): Promise<Foto> {
  if (original.mimeType && !TIPOS_ACEPTADOS.includes(original.mimeType)) {
    throw new Error('Usa fotos JPEG o PNG.');
  }

  for (const intento of INTENTOS) {
    const contexto = ImageManipulator.manipulate(original.uri);
    const tamano = nuevoTamano(original.width, original.height, intento.lado);
    if (tamano) contexto.resize(tamano);
    const imagen = await contexto.renderAsync();
    const resultado = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: intento.calidad });

    const peso = await pesoDe(resultado.uri);
    if (peso <= MAX_BYTES_FOTO) {
      return { uri: resultado.uri, nombre: `foto-${Date.now()}-${numero}.jpg`, tipo: 'image/jpeg' };
    }
  }
  throw new Error('La foto es demasiado pesada. Prueba con otra.');
}
