import { claseDeAncho, columnasDe } from '@/componentes/estructura/useTamano';

test('punto de quiebre entre celular y tablet, y columnas', () => {
  expect(claseDeAncho(360)).toBe('celular');
  expect(claseDeAncho(599)).toBe('celular');
  expect(claseDeAncho(600)).toBe('mediana');
  expect(claseDeAncho(1024)).toBe('expandida');
  expect(columnasDe('celular')).toBe(1);
  expect(columnasDe('mediana')).toBe(2);
  expect(columnasDe('expandida')).toBe(3);
});
