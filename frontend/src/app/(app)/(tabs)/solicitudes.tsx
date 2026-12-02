// Pestaña provisional: se construye en su propio flujo
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Contenedor from '@/componentes/estructura/Contenedor';

export default function Pantalla() {
  return (
    <Contenedor enPestana desplazable={false}>
      <EstadoPantalla tipo="vacio" titulo="Solicitudes" mensaje="Próximamente. Aquí vas a ver las solicitudes que envías y recibes." />
    </Contenedor>
  );
}
