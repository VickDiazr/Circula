// Detalle de una publicación (GET /listings/{id})
import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import * as publicaciones from '@/api/publicaciones';
import Aviso from '@/componentes/base/Aviso';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import GaleriaFotos from '@/componentes/publicaciones/GaleriaFotos';
import { etiquetaPublicacion } from '@/componentes/publicaciones/TarjetaPublicacion';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

export default function DetallePublicacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { perfil } = useSesion();
  const pedir = useCallback(() => publicaciones.ver(Number(id)), [id]);
  const { datos: p, cargando, error, recargar } = useCarga(pedir);

  if (cargando) return <Contenedor titulo="Publicación"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !p) {
    return (
      <Contenedor titulo="Publicación">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta publicación.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  const propia = p.ownerId === perfil?.id;
  const estado = etiquetaPublicacion(p);

  return (
    <Contenedor titulo={p.name}>
      <GaleriaFotos fotos={p.images} nombre={p.name} />
      <View style={estilos.cabecera}>
        <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />
        <Texto variante="titulo-1" accessibilityRole="header">{p.name}</Texto>
        <Texto variante="precio" color="brandInk">
          {formatearPrecio(p.price)} <Texto variante="cuerpo" color="ink2">/ día</Texto>
        </Texto>
        <Texto color="ink2">{p.category.name} · {p.generalLocation}</Texto>
      </View>

      {p.status === 'PAUSED' && !propia && (
        <Aviso tipo="info" texto="Esta publicación está pausada: puedes verla, pero por ahora no se puede solicitar." />
      )}

      <Tarjeta>
        <Texto variante="titulo-3">Descripción</Texto>
        <Texto>{p.description}</Texto>
      </Tarjeta>

      <Tarjeta>
        <Texto variante="titulo-3">Quién lo ofrece</Texto>
        <Texto>{propia ? 'Tú' : p.owner?.name}</Texto>
        {p.preciseLocation ? (
          <Texto color="ink2">Dirección: {p.preciseLocation}</Texto>
        ) : (
          <Texto variante="pista" color="ink3">La dirección exacta se muestra cuando aceptan tu solicitud.</Texto>
        )}
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  cabecera: { gap: espacio[2] },
});
