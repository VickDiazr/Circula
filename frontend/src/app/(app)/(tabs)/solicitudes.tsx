// Solicitudes recibidas (HU 10) y enviadas (HU 51).
// Celular: la lista y el seguimiento en otra pantalla. Tablet: lista y seguimiento lado a lado.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import * as solicitudes from '@/api/solicitudes';
import { Reservation } from '@/api/tipos';
import Boton from '@/componentes/base/Boton';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Segmentos from '@/componentes/base/Segmentos';
import Contenedor from '@/componentes/estructura/Contenedor';
import ListaDetalle from '@/componentes/estructura/ListaDetalle';
import { useTamano } from '@/componentes/estructura/useTamano';
import DetalleSolicitud from '@/componentes/solicitudes/DetalleSolicitud';
import TarjetaSolicitud from '@/componentes/solicitudes/TarjetaSolicitud';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { contarPorLado, enHistorial, Lado, ordenarSolicitudes } from '@/utilidades/estadosSolicitud';
import { useCarga } from '@/utilidades/useCarga';

type Filtro = 'responder' | 'curso' | 'historial';

async function cargarTodo() {
  const [enviadas, recibidas] = await Promise.all([solicitudes.mias('renter'), solicitudes.mias('owner')]);
  return { enviadas, recibidas };
}

// Qué solicitudes entran en cada filtro
function filtrar(lista: Reservation[], filtro: Filtro, lado: Lado) {
  if (filtro === 'historial') return lista.filter((s) => enHistorial(s.status));
  if (filtro === 'responder') return lista.filter((s) => s.status === 'PENDING');
  // Para la empresa "en curso" no incluye las que están por responder
  return lista.filter((s) => !enHistorial(s.status) && (lado === 'enviada' || s.status !== 'PENDING'));
}

export default function Solicitudes() {
  const { perfil } = useSesion();
  const { colores } = useTema();
  const { ladoALado } = useTamano();
  const esPersona = perfil?.role === 'PERSON';
  const [lado, setLado] = useState<Lado>(esPersona ? 'enviada' : 'recibida');
  const { filtro: filtroUrl } = useLocalSearchParams<{ filtro?: string }>();
  const [filtro, setFiltro] = useState<Filtro>(filtroUrl === 'historial' ? 'historial' : esPersona ? 'curso' : 'responder');
  const [elegida, setElegida] = useState<number | null>(null);
  const { datos, cargando, error, recargar } = useCarga(cargarTodo, true);

  const [urlVista, setUrlVista] = useState(filtroUrl);
  if (filtroUrl !== urlVista) {
    setUrlVista(filtroUrl);
    if (filtroUrl === 'historial') {
      setLado('enviada');
      setFiltro('historial');
      setElegida(null);
    }
  }
  useEffect(() => {
    if (filtroUrl) router.setParams({ filtro: undefined });
  }, [filtroUrl]);

  const todas = lado === 'enviada' ? datos?.enviadas ?? [] : datos?.recibidas ?? [];
  const lista = ordenarSolicitudes(filtrar(todas, filtro, lado), lado);
  const actual = lista.find((s) => s.id === elegida) ?? null;
  const porEnviadas = contarPorLado(datos?.enviadas ?? [], 'enviada');
  const porRecibidas = contarPorLado(datos?.recibidas ?? [], 'recibida');

  // En recibidas primero va lo que está por responder
  function cambiarLado(nuevo: Lado) {
    setLado(nuevo);
    setFiltro(nuevo === 'recibida' ? 'responder' : 'curso');
    setElegida(null);
  }

  function abrir(s: Reservation) {
    if (ladoALado) setElegida(s.id);
    else router.push({ pathname: '/solicitud/[id]', params: { id: s.id, lado } });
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
          <TarjetaSolicitud solicitud={item} lado={lado} seleccionada={ladoALado && item.id === elegida} onPress={() => abrir(item)} />
        )}
        ListEmptyComponent={
          <EstadoPantalla tipo="vacio"
            titulo={filtro === 'historial' ? 'Tu historial está vacío' : filtro === 'responder' ? 'Nada por responder' : 'Nada en curso'}
            mensaje={lado === 'enviada' ? 'Busca algo en Explorar y pide las fechas que necesitas.'
              : 'Cuando alguien quiera alquilar lo que publicaste, aparecerá aquí.'} />
        }
      />
    );
  }

  // Las enviadas no tienen "Por responder": eso lo decide quien publica
  const filtros = lado === 'enviada'
    ? [{ valor: 'curso' as const, texto: 'En curso' }, { valor: 'historial' as const, texto: 'Historial' }]
    : [
        { valor: 'responder' as const, texto: 'Por responder' },
        { valor: 'curso' as const, texto: 'En curso' },
        { valor: 'historial' as const, texto: 'Historial' },
      ];

  return (
    <Contenedor enPestana titulo={esPersona ? 'Mis solicitudes' : 'Solicitudes'} volver={false} ancho="amplio"
      desplazable={false} style={{ padding: 0, gap: 0, maxWidth: undefined }}>
      <View style={estilos.cabecera}>
        <Boton texto="Actualizar" variante="texto" pequeno onPress={recargar} cargando={cargando && !!datos} style={estilos.actualizar} />
        {esPersona && (
          <Segmentos subrayado valor={lado} onCambiar={cambiarLado} opciones={[
            { valor: 'enviada', texto: porEnviadas ? `Enviadas (${porEnviadas})` : 'Enviadas' },
            { valor: 'recibida', texto: porRecibidas ? `Recibidas (${porRecibidas})` : 'Recibidas' },
          ]} />
        )}
        <Segmentos valor={filtro} onCambiar={(f) => { setFiltro(f); setElegida(null); }} opciones={filtros} />
      </View>
      <ListaDetalle
        lista={contenidoLista}
        detalle={actual && <DetalleSolicitud key={actual.id} solicitud={actual} lado={lado} onCambio={recargar} />}
        onCerrarDetalle={() => setElegida(null)}
        textoSinDetalle="Elige una solicitud para ver su seguimiento."
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  cabecera: { gap: espacio[4], paddingHorizontal: espacio[4], paddingTop: espacio[2], paddingBottom: espacio[2] },
  actualizar: { alignSelf: 'flex-end' },
  lista: { padding: espacio[4], gap: espacio[3], flexGrow: 1 },
});
