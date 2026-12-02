// Tarjeta de una publicación: foto, nombre, precio por día y zona.
// Opcionalmente muestra su estado (Activa / Pausada) y acciones debajo.
import { ReactNode, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Listing } from '@/api/tipos';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearPrecio } from '@/utilidades/formato';

type Props = {
  publicacion: Listing;
  onPress?: () => void;
  conEstado?: boolean;
  seleccionada?: boolean;
  children?: ReactNode;
};

export function etiquetaPublicacion(p: Listing) {
  return p.status === 'ACTIVE'
    ? { texto: 'Activa', tipo: 'bien' as const }
    : { texto: 'Pausada', tipo: 'cerrado' as const };
}

export default function TarjetaPublicacion({ publicacion: p, onPress, conEstado, seleccionada, children }: Props) {
  const { colores } = useTema();
  const [sinFoto, setSinFoto] = useState(false);
  const estado = etiquetaPublicacion(p);

  return (
    <Tarjeta
      onPress={onPress}
      seleccionada={seleccionada}
      accessibilityLabel={`${p.name}, ${formatearPrecio(p.price)} por día, ${p.generalLocation}${conEstado ? ', ' + estado.texto : ''}`}
    >
      {p.images[0] && !sinFoto ? (
        // Las URLs tienen firma temporal: si falla, se muestra un espacio vacío hasta recargar
        <Image source={{ uri: p.images[0] }} style={estilos.foto} onError={() => setSinFoto(true)} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[estilos.foto, { backgroundColor: colores.sunken }]} />
      )}
      {conEstado && <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />}
      <Texto variante="titulo-tarjeta" numberOfLines={2}>{p.name}</Texto>
      <Texto variante="titulo-tarjeta" color="brandInk">{formatearPrecio(p.price)} / día</Texto>
      <Texto variante="pista" color="ink2">{p.generalLocation}</Texto>
      {children}
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radio.md },
});
