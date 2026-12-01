import { contrasena, correo, precio, requerido, sinErrores, textoAPrecio } from '@/utilidades/validaciones';

describe('validaciones', () => {
  test('correo', () => {
    expect(correo('')).not.toBe('');
    expect(correo('juan@correo')).not.toBe('');
    expect(correo('juan@unal.edu.co')).toBe('');
  });

  test('contraseña con 8 caracteres, letras y números', () => {
    expect(contrasena('abc12')).not.toBe('');
    expect(contrasena('abcdefgh')).not.toBe('');
    expect(contrasena('12345678')).not.toBe('');
    expect(contrasena('Circula123')).toBe('');
  });

  test('precio', () => {
    expect(precio('')).not.toBe('');
    expect(precio('0')).not.toBe('');
    expect(precio('12a')).not.toBe('');
    expect(precio('150.000')).toBe('');
    expect(textoAPrecio('150.000')).toBe(150000);
  });

  test('requerido y sinErrores', () => {
    expect(requerido('  ', 'el nombre')).toBe('Escribe el nombre.');
    expect(sinErrores({ a: '', b: '' })).toBe(true);
    expect(sinErrores({ a: '', b: 'mal' })).toBe(false);
  });
});
