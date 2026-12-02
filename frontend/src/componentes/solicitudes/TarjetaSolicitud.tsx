// Fila de una solicitud en la lista: foto, nombre, fechas, total y estado
import { Image, StyleSheet, View } from 'react-native';
import { Reservation } from '@/api/tipos';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { etiquetaSolicitud, Lado } from '@/utilidades/estadosSolicitud';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';

type Props = { solicitud: Reservation; lado: Lado; seleccionada?: boolean; onPress: () => void };

export default function TarjetaSolicitud({ solicitud: s, lado, seleccionada, onPress }: Props) {
  const { colores } = useTema();
  const estado = etiquetaSolicitud(s.status, lado);
  const fechas = `${formatearFecha(s.startDate)} al ${formatearFecha(s.endDate)}`;

  return (
    <Tarjeta onPress={onPress} seleccionada={seleccionada}
      accessibilityLabel={`${s.listing.name}, ${fechas}, ${formatearPrecio(s.total)}, ${estado.texto}`}>
      <View style={estilos.fila}>
        {s.listing.images[0] ? (
          <Image source={{ uri: s.listing.images[0] }} style={estilos.foto} />
        ) : (
          <View style={[estilos.foto, { backgroundColor: colores.sunken }]} />
        )}
        <View style={estilos.info}>
          <Texto variante="titulo-tarjeta" numberOfLines={1}>{s.listing.name}</Texto>
          <Texto variante="pista" color="ink2">{fechas}</Texto>
          <Texto variante="etiqueta">{formatearPrecio(s.total)}</Texto>
        </View>
      </View>
      <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espacio[3] },
  foto: { width: 64, height: 64, borderRadius: radio.md },
  info: { flex: 1, gap: 2 },
});
