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

export function textoAPrecio(valor: string) {
  return Number(valor.replace(/\./g, '').trim());
}

// Devuelve true si no hay ningún error en el objeto de errores
export function sinErrores(errores: Record<string, string>) {
  return Object.values(errores).every((e) => !e);
}
