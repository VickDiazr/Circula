// Validaciones de formularios. Devuelven el mensaje de error o '' si está bien.

export function requerido(valor: string, nombre: string) {
  return valor.trim() ? '' : `Escribe ${nombre}.`;
}

export function correo(valor: string) {
  if (!valor.trim()) return 'Escribe tu correo.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()) ? '' : 'Revisa el correo: debe ser como nombre@correo.com.';
}

// Mínimo 8 caracteres, con al menos una letra y un número
export function contrasena(valor: string) {
  if (valor.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(valor) || !/\d/.test(valor)) return 'La contraseña debe tener letras y números.';
  return '';
}

// Precio en pesos: solo números, mayor a cero (acepta puntos de miles)
export function precio(valor: string) {
  const limpio = valor.replace(/\./g, '').trim();
  if (!limpio) return 'Escribe el precio.';
  if (!/^\d+$/.test(limpio) || Number(limpio) <= 0) return 'El precio debe ser un número mayor a cero.';
  return '';
}

// Cédula: solo números, entre 6 y 10 dígitos
export function cedula(valor: string) {
  if (!valor.trim()) return 'Escribe tu número de cédula.';
  return /^\d{6,10}$/.test(valor.trim()) ? '' : 'La cédula debe tener entre 6 y 10 números, sin puntos.';
}

// NIT con dígito de verificación: 900123456-7
export function nit(valor: string) {
  if (!valor.trim()) return 'Escribe el NIT.';
  return /^\d{9}-\d$/.test(valor.trim()) ? '' : 'Escribe el NIT con el dígito de verificación, así: 900123456-7.';
}

// Código de confirmación de 6 números
export function codigo(valor: string) {
  return /^\d{6}$/.test(valor.trim()) ? '' : 'El código tiene 6 números.';
}

// Tarjeta de prueba: entre 13 y 19 números (se aceptan espacios)
export function numeroTarjeta(valor: string) {
  const limpio = valor.replace(/\s/g, '');
  if (!limpio) return 'Escribe el número de la tarjeta.';
  return /^\d{13,19}$/.test(limpio) ? '' : 'El número de la tarjeta debe tener entre 13 y 19 números.';
}

// Vencimiento MM/AA, no vencida
export function vencimiento(valor: string, hoy = new Date()) {
  const m = /^(\d{2})\/(\d{2})$/.exec(valor.trim());
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return 'Escribe el vencimiento así: MM/AA.';
  const fin = new Date(2000 + Number(m[2]), Number(m[1]), 0, 23, 59);
  return fin >= hoy ? '' : 'La tarjeta está vencida.';
}

export function cvv(valor: string) {
  return /^\d{3,4}$/.test(valor.trim()) ? '' : 'El código de seguridad tiene 3 o 4 números.';
}

// Pago simulado: una tarjeta que termina en 0000 se rechaza; cualquier otra se aprueba
// Tarjeta de prueba: termina en 0000 = rechazada, en 1111 = el banco no responde, otra = aprobada
export function resultadoTarjeta(numero: string): 'APPROVE' | 'FAIL' | 'TIMEOUT' {
  const n = numero.replace(/\s/g, '');
  if (n.endsWith('0000')) return 'FAIL';
  if (n.endsWith('1111')) return 'TIMEOUT';
  return 'APPROVE';
}

export function textoAPrecio(valor: string) {
  return Number(valor.replace(/\./g, '').trim());
}

// Devuelve true si no hay ningún error en el objeto de errores
export function sinErrores(errores: Record<string, string>) {
  return Object.values(errores).every((e) => !e);
}
