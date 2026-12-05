// Seguimiento de una solicitud en pantalla completa (celular y desde el Panel)
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import * as solicitudes from '@/api/solicitudes';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Contenedor from '@/componentes/estructura/Contenedor';
import DetalleSolicitud from '@/componentes/solicitudes/DetalleSolicitud';
import { Lado } from '@/utilidades/estadosSolicitud';
import { useCarga } from '@/utilidades/useCarga';

export default function Seguimiento() {
  const { id, lado } = useLocalSearchParams<{ id: string; lado: Lado }>();
  // No hay ruta para ver una sola solicitud: se busca en la lista que corresponde
  const pedir = useCallback(async () => {
    const lista = await solicitudes.mias(lado === 'recibida' ? 'received' : 'sent');
    return lista.find((s) => s.id === Number(id)) ?? null;
  }, [id, lado]);
  const { datos: s, cargando, error, recargar } = useCarga(pedir, true);

  if (cargando && !s) return <Contenedor titulo="Seguimiento"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (!s) {
    return (
      <Contenedor titulo="Seguimiento">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta solicitud.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  return (
    <Contenedor titulo="Seguimiento" desplazable={false} ancho="amplio" cubreAbajo style={{ padding: 0, maxWidth: undefined }}>
      <DetalleSolicitud solicitud={s} lado={lado === 'recibida' ? 'recibida' : 'enviada'} onCambio={recargar} enPantalla />
    </Contenedor>
  );
}
