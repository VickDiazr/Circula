// Pestañas principales con la barra propia del prototipo.
// Persona: Explorar, Solicitudes, Publicaciones, Perfil. Empresa: Panel, Publicaciones, Solicitudes, Perfil.
import { Tabs } from 'expo-router/tabs';
import { useCallback, useEffect } from 'react';
import { escucharCambios } from '@/api/cambios';
import * as solicitudes from '@/api/solicitudes';
import BarraPestanas, { Pestana } from '@/componentes/navegacion/BarraPestanas';
import { useTamano } from '@/componentes/estructura/useTamano';
import { useSesion } from '@/sesion/SesionContexto';
import { useTema } from '@/tema/TemaContexto';
import { contarPendientes } from '@/utilidades/estadosSolicitud';
import { useCarga } from '@/utilidades/useCarga';

// Si falla, la barra sigue sin contador
async function contarDe(persona: boolean) {
  try {
    const [enviadas, recibidas] = await Promise.all([
      persona ? solicitudes.mias('renter') : Promise.resolve([]),
      solicitudes.mias('owner'),
    ]);
    return contarPendientes(enviadas, recibidas);
  } catch {
    return 0;
  }
}

export default function LayoutPestanas() {
  const { colores } = useTema();
  const { esTablet } = useTamano();
  const { perfil } = useSesion();
  const persona = perfil?.role === 'PERSON';
  // Solicitudes que esperan algo de ti; se recalcula al cambiar de pestaña
  // y al volver de otra pantalla (por ejemplo, después de aceptar o pagar)
  const pedir = useCallback(() => contarDe(persona), [persona]);
  const { datos: pendientes, recargar } = useCarga(pedir, true);
  useEffect(() => escucharCambios(recargar), [recargar]);

  const pestanas: Pestana[] = persona
    ? [
        { ruta: 'index', titulo: 'Explorar', icono: 'compass-outline' },
        { ruta: 'solicitudes', titulo: 'Solicitudes', icono: 'list-outline', contador: pendientes ?? 0 },
        { ruta: 'publicaciones', titulo: 'Publicaciones', icono: 'pricetag-outline' },
        { ruta: 'perfil', titulo: 'Perfil', icono: 'person-outline' },
      ]
    : [
        { ruta: 'panel', titulo: 'Panel', icono: 'bar-chart-outline' },
        { ruta: 'publicaciones', titulo: 'Publicaciones', icono: 'storefront-outline' },
        { ruta: 'solicitudes', titulo: 'Solicitudes', icono: 'file-tray-outline', contador: pendientes ?? 0 },
        { ruta: 'perfil', titulo: 'Perfil', icono: 'person-outline' },
      ];

  return (
    <Tabs
      tabBar={(props) => <BarraPestanas {...props} pestanas={pestanas} />}
      screenListeners={{ state: recargar }}
      screenOptions={{
        headerShown: false,
        tabBarPosition: esTablet ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colores.ground },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="panel" />
      <Tabs.Screen name="solicitudes" />
      <Tabs.Screen name="publicaciones" />
      <Tabs.Screen name="perfil" />
    </Tabs>
  );
}
