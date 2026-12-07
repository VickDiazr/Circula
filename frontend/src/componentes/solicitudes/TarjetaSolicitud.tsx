// Fila de una solicitud: anillo pequeño de avance, objeto, fechas, qué sigue, estado y total
import { Pressable, StyleSheet, View } from 'react-native';
import { Reservation } from '@/api/tipos';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Icono from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { useLetraGrande } from '@/componentes/estructura/useTamano';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { etiquetaSolicitud, Lado, pasoActual, PASOS, siguienteAccion } from '@/utilidades/estadosSolicitud';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import AnilloAvance from './AnilloAvance';

type Props = { solicitud: Reservation; lado: Lado; seleccionada?: boolean; onPress: () => void };

export default function TarjetaSolicitud({ solicitud: s, lado, seleccionada, onPress }: Props) {
  const { colores } = useTema();
  const grande = useLetraGrande(); // con letra grande el total va debajo y no al lado
  const estado = etiquetaSolicitud(s.status, lado);
  const fechas = `${formatearFecha(s.startDate)} al ${formatearFecha(s.endDate)}`;
  const sigue = siguienteAccion(s, lado);
  // En recibidas se muestra quién pide
  const quien = lado === 'recibida' ? `Lo solicita: ${s.renter.name}` : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${s.listing.title}, ${quien ? quien + ', ' : ''}${fechas}, ${formatearPrecio(s.amounts.totalAmount)}, ${estado.texto}. ${sigue}`}
      accessibilityState={{ selected: !!seleccionada }}
      style={({ pressed }) => [
        estilos.fila,
        {
          backgroundColor: colores.surface,
          borderColor: seleccionada ? colores.brand : colores.line,
          borderWidth: seleccionada ? 2 : 1,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={estilos.anillo}>
        <AnilloAvance paso={pasoActual(s.status)} total={PASOS.length} tam={48} grosor={4} />
        <View style={estilos.icono}><Icono nombre="pricetag-outline" color="brandInk" tam={18} /></View>
      </View>
      <View style={estilos.info}>
        <Texto variante="titulo-tarjeta" numberOfLines={2}>{s.listing.title}</Texto>
        {!!quien && <Texto variante="pista" color="ink2">{quien}</Texto>}
        <Texto variante="pista" color="ink2">{fechas}</Texto>
        <Texto variante="pista" color="ink3">{sigue}</Texto>
        <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />
        {grande && <Texto variante="titulo-3">{formatearPrecio(s.amounts.totalAmount)}</Texto>}
      </View>
      {!grande && (
        <View style={estilos.total}>
          <Texto variante="titulo-3">{formatearPrecio(s.amounts.totalAmount)}</Texto>
          <Icono nombre="chevron-forward" tam={18} />
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], padding: espacio[4], borderRadius: radio.xl },
  anillo: { width: 48, height: 48 },
  icono: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
