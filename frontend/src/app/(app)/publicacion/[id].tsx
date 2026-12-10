// Detalle de una publicación (GET /listings/{id}). Desde aquí se va a solicitar el alquiler (HU 9).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import * as publicaciones from '@/api/publicaciones';
import Aviso from '@/componentes/base/Aviso';
import Avatar from '@/componentes/base/Avatar';
import Boton from '@/componentes/base/Boton';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useTamano } from '@/componentes/estructura/useTamano';
import GaleriaFotos from '@/componentes/publicaciones/GaleriaFotos';
import { etiquetaPublicacion } from '@/componentes/publicaciones/TarjetaPublicacion';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { TARIFAS_EJEMPLO } from '@/utilidades/costos';
import { formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

export default function DetallePublicacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { perfil } = useSesion();
  const { esTablet } = useTamano();
  const pedir = useCallback(() => publicaciones.ver(Number(id)), [id]);
  const { datos: p, cargando, error, recargar } = useCarga(pedir);

  if (cargando) return <Contenedor titulo="Detalle"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !p) {
    return (
      <Contenedor titulo="Detalle">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta publicación.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  const propia = p.owner.id === perfil?.id;
  const estado = etiquetaPublicacion(p);
  // Solo una persona puede solicitar, y no su propia publicación
  const puedeSolicitar = perfil?.role === 'PERSON' && !propia && p.status === 'ACTIVE';

  let pie = null;
  if (puedeSolicitar) {
    pie = <Boton texto="Solicitar alquiler" onPress={() => router.push(`/solicitar/${p.id}`)} />;
  } else if (perfil?.role === 'BUSINESS' && !propia) {
    pie = <Aviso tipo="info" texto="Las cuentas de empresa ofrecen objetos; para alquilar usa una cuenta de persona." />;
  }

  return (
    <Contenedor titulo="Detalle" ancho={esTablet ? 'amplio' : 'formulario'} pie={pie}>
      {/* En tablet: fotos a la izquierda e información a la derecha */}
      <View style={[estilos.columna, esTablet && estilos.columnas]}>
        <View style={[estilos.columna, esTablet && estilos.flex]}>
          <GaleriaFotos fotos={p.images} nombre={p.title} categoria={p.category.name} />
        </View>

        <View style={[estilos.columna, esTablet && estilos.flex]}>
          <View style={estilos.cabecera}>
            <View style={estilos.insignias}>
              <Insignia texto="Alquiler" icono="pricetag-outline" />
              <Texto variante="etiqueta" color="ink2">{p.category.name}</Texto>
              {propia && <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />}
            </View>
            <Texto variante="titulo-1" accessibilityRole="header">{p.title}</Texto>
            <Texto variante="precio">
              {formatearPrecio(p.pricePerDay)} <Texto color="ink2">por día</Texto>
            </Texto>
          </View>

          {p.status === 'PAUSED' && !propia && (
            <Aviso tipo="info" texto="Esta publicación está pausada: puedes verla, pero por ahora no se puede solicitar." />
          )}

          <Texto variante="titulo-2">Descripción</Texto>
          <Texto>{p.description}</Texto>

          {!propia && (
            <Tarjeta>
              <Texto variante="titulo-3">Qué pagas</Texto>
              <Texto>
                {`Pagas el alquiler por día, una póliza del ${Math.round(TARIFAS_EJEMPLO.poliza * 100)} % y una tarifa de servicio del ${Math.round(TARIFAS_EJEMPLO.servicio * 100)} %. No hay depósito. Solo pagas si el dueño acepta tu solicitud.`}
              </Texto>
              <Texto variante="pista" color="ink2">La póliza es simulada en esta versión de prueba.</Texto>
            </Tarjeta>
          )}

          <Tarjeta style={estilos.fila}>
            <Avatar nombre={propia ? perfil?.name ?? '' : p.owner.name ?? '?'} />
            <View style={estilos.flex}>
              <Texto variante="titulo-3">{propia ? 'Tú' : p.owner.name}</Texto>
              <Texto variante="pista" color="ink2">{propia ? 'Esta es tu publicación' : 'Ofrece este alquiler'}</Texto>
            </View>
          </Tarjeta>

          <Texto variante="titulo-2">Ubicación aproximada</Texto>
          <View style={estilos.ubicacion}>
            <Icono nombre="location-outline" color="ink2" tam={18} />
            <Texto color="ink2">{p.zone.name}</Texto>
          </View>
          <Texto variante="pista" color="ink3">
            {p.pickupAddress ? `Dirección de recogida: ${p.pickupAddress}` : 'La dirección exacta se muestra cuando pagues el alquiler.'}
          </Texto>
        </View>
      </View>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  cabecera: { gap: espacio[2] },
  insignias: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio[2] },
  columnas: { flexDirection: 'row', gap: espacio[6], alignItems: 'flex-start' },
  columna: { gap: espacio[4] },
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  ubicacion: { flexDirection: 'row', alignItems: 'center', gap: espacio[1] },
});
