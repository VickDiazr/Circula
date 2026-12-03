// Pestaña provisional: se construye en su propio flujo
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Contenedor from '@/componentes/estructura/Contenedor';

export default function Pantalla() {
  return (
    <Contenedor enPestana desplazable={false}>
      <EstadoPantalla tipo="vacio" titulo="Mis publicaciones" mensaje="Próximamente. Aquí vas a crear y administrar tus publicaciones." />
    </Contenedor>
  );
}
