import { router } from 'expo-router';
import Boton from '@/componentes/base/Boton';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';

// Inicio provisional: los flujos (cuenta, publicaciones…) llegan en las siguientes ramas
export default function Inicio() {
  return (
    <Contenedor>
      <Texto variante="titulo-bienvenida">Circula</Texto>
      <Texto color="ink2">Alquila cerca de ti. Esta es la base del front; las pantallas llegan por flujos.</Texto>
      <Boton texto="Ver muestra de componentes" onPress={() => router.push('/muestra')} />
    </Contenedor>
  );
}
