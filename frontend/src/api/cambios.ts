const oyentes = new Set<() => void>();

export function escucharCambios(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function avisarCambio() {
  oyentes.forEach((oyente) => oyente());
}
