// Categorías y zonas para filtros y formularios (GET /categories y /zones)
import { useCallback } from 'react';
import { verCategorias, verZonas } from '@/api/catalogos';
import { useCarga } from './useCarga';

export function useCatalogos() {
  const pedir = useCallback(() => Promise.all([verCategorias(), verZonas()]), []);
  const { datos, error, recargar } = useCarga(pedir);
  return { categorias: datos?.[0] ?? [], zonas: datos?.[1] ?? [], error, recargar };
}
