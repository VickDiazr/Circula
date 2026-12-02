// Solicitudes recibidas (HU 10) y enviadas (HU 51). En tablet, lista y detalle lado a lado.
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import * as solicitudes from '@/api/solicitudes';
import Chip from '@/componentes/base/Chip';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import ListaDetalle from '@/componentes/estructura/ListaDetalle';
import DetalleSolicitud from '@/componentes/solicitudes/DetalleSolicitud';
import TarjetaSolicitud from '@/componentes/solicitudes/TarjetaSolicitud';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { Lado, ordenarSolicitudes } from '@/utilidades/estadosSolicitud';
import { useCarga } from '@/utilidades/useCarga';

export default function Solicitudes() {
  const { perfil } = useSesion();
  const { colores } = useTema();
  // Las empresas no alquilan, así que solo reciben
  const esPersona = perfil?.role === 'PERSON';
  const [lado, setLado] = useState<Lado>(esPersona ? 'enviada' : 'recibida');
  const [elegida, setElegida] = useState<number | null>(null);
  const pedir = useCallback(() => solicitudes.mias(lado === 'enviada' ? 'sent' : 'received'), [lado]);
  const { datos, cargando, error, recargar } = useCarga(pedir, true);

  const lista = ordenarSolicitudes(datos ?? [], lado);
  const actual = lista.find((s) => s.id === elegida) ?? null;

  function cambiarLado(nuevo: Lado) {
    setLado(nuevo);
    setElegida(null);
  }

  let contenidoLista;
  if (cargando && !datos) contenidoLista = <EstadoPantalla tipo="cargando" mensaje="Cargando solicitudes…" />;
  else if (error && !datos) contenidoLista = <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;
  else {
    contenidoLista = (
      <FlatList
        data={lista}
        keyExtractor={(s) => String(s.id)}
        contentContainerStyle={estilos.lista}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={recargar} tintColor={colores.brandInk} />}
        renderItem={({ item }) => (
          <TarjetaSolicitud solicitud={item} lado={lado} seleccionada={item.id === elegida}
            onPress={() => setElegida(item.id)} />
        )}
        ListEmptyComponent={
          <EstadoPantalla tipo="vacio"
            titulo={lado === 'enviada' ? 'No has enviado solicitudes' : 'No tienes solicitudes'}
            mensaje={lado === 'enviada' ? 'Busca algo en Explorar y pide las fechas que necesitas.'
              : 'Cuando alguien quiera alquilar lo que publicaste, aparecerá aquí.'} />
        }
      />
    );
  }

  return (
    <Contenedor enPestana ancho="amplio" desplazable={false} style={{ padding: 0 }}>
      <View style={estilos.cabecera}>
        <Texto variante="titulo-1" accessibilityRole="header">Solicitudes</Texto>
        {esPersona && (
          <View style={estilos.pestanas} accessibilityRole="tablist">
            <Chip texto="Enviadas" seleccionado={lado === 'enviada'} onPress={() => cambiarLado('enviada')} />
            <Chip texto="Recibidas" seleccionado={lado === 'recibida'} onPress={() => cambiarLado('recibida')} />
          </View>
        )}
      </View>
      <ListaDetalle
        lista={contenidoLista}
        detalle={actual && <DetalleSolicitud key={actual.id} solicitud={actual} lado={lado} onCambio={recargar} />}
        onCerrarDetalle={() => setElegida(null)}
        textoSinDetalle="Elige una solicitud para ver el detalle."
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  cabecera: { gap: espacio[3], paddingHorizontal: espacio[4], paddingTop: espacio[4], paddingBottom: espacio[2] },
  pestanas: { flexDirection: 'row', gap: espacio[2] },
  lista: { padding: espacio[4], gap: espacio[3], flexGrow: 1 },
});
