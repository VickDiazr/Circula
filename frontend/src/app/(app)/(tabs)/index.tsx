// Pestaña provisional: se construye en su propio flujo
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Contenedor from '@/componentes/estructura/Contenedor';

export default function Pantalla() {
  return (
    <Contenedor enPestana desplazable={false}>
      <EstadoPantalla tipo="vacio" titulo="Explorar" mensaje="Próximamente. Aquí vas a buscar alquileres por categoría y ubicación." />
    </Contenedor>
  );
}
