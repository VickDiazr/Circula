import {
  cedula, codigo, contrasena, correo, cvv, nit, numeroTarjeta, precio, requerido, resultadoTarjeta, sinErrores, textoAPrecio,
  vencimiento,
} from '@/utilidades/validaciones';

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

describe('validaciones de la cuenta', () => {
  test('cédula solo números, 6 a 10', () => {
    expect(cedula('1012345678')).toBe('');
    expect(cedula('1.012.345')).not.toBe('');
    expect(cedula('123')).not.toBe('');
  });

  test('NIT con dígito de verificación', () => {
    expect(nit('900123456-7')).toBe('');
    expect(nit('900123456')).not.toBe('');
  });

  test('código de 6 números', () => {
    expect(codigo('123456')).toBe('');
    expect(codigo('12345')).not.toBe('');
  });

  test('tarjeta de prueba', () => {
    expect(numeroTarjeta('4242 4242 4242 4242')).toBe('');
    expect(numeroTarjeta('1234')).not.toBe('');
    expect(vencimiento('12/30', new Date(2026, 11, 5))).toBe('');
    expect(vencimiento('11/26', new Date(2026, 11, 5))).toBe('La tarjeta está vencida.');
    expect(vencimiento('13/30')).not.toBe('');
    expect(cvv('123')).toBe('');
    expect(resultadoTarjeta('4000 0000 0000 0000')).toBe('FAIL');
    expect(resultadoTarjeta('4242 4242 4242 4242')).toBe('APPROVE');
    expect(resultadoTarjeta('4000 1111 1111 1111')).toBe('TIMEOUT');
  });
});
