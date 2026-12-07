// Catálogos sin sesión: /categories y /zones. Cambian muy poco: se piden una vez y se guardan.
import { pedir } from './cliente';
import { USAR_MOCK } from './config';
import * as mock from './mock/servidor';
import { Category, Zone } from './tipos';

let categorias: Promise<Category[]> | null = null;
let zonas: Promise<Zone[]> | null = null;

// GET /categories
export function verCategorias() {
  if (USAR_MOCK) return mock.verCategorias();
  categorias ??= pedir<Category[]>('GET', '/categories').catch((e) => {
    categorias = null; // si falla, se vuelve a intentar la próxima vez
    throw e;
  });
  return categorias;
}

// GET /zones
export function verZonas() {
  if (USAR_MOCK) return mock.verZonas();
  zonas ??= pedir<Zone[]>('GET', '/zones').catch((e) => {
    zonas = null;
    throw e;
  });
  return zonas;
}
