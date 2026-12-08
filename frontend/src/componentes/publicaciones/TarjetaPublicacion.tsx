// Publicación en Explorar. En celular es una fila (foto a la izquierda);
// en tablet, una tarjeta con la foto arriba, como las láminas del prototipo.
import { Pressable, StyleSheet, View } from 'react-native';
import { EstadoListing, ListingCard } from '@/api/tipos';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Miniatura from '@/componentes/base/Miniatura';
import Texto from '@/componentes/base/Texto';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearPrecio } from '@/utilidades/formato';

type Props = { publicacion: ListingCard; onPress: () => void; fila?: boolean };

export function etiquetaPublicacion(p: { status: EstadoListing }) {
  return p.status === 'ACTIVE'
    ? { texto: 'Activa', tipo: 'bien' as const }
    : { texto: 'Pausada', tipo: 'cerrado' as const };
}

function Datos({ p }: { p: ListingCard }) {
  return (
    <>
      <Insignia texto="Alquiler" icono="pricetag-outline" />
      <Texto variante="titulo-tarjeta" numberOfLines={2}>{p.title}</Texto>
      <View style={estilos.linea}>
        {p.owner && (
          <View style={estilos.dato}>
            <Icono nombre="person-outline" color="ink2" tam={14} />
            <Texto variante="pista" color="ink2" numberOfLines={1}>{p.owner.name}</Texto>
          </View>
        )}
        <View style={estilos.dato}>
          <Icono nombre="location-outline" color="ink2" tam={14} />
          <Texto variante="pista" color="ink2" numberOfLines={1}>{p.zone.name}</Texto>
        </View>
      </View>
      <Texto variante="titulo-tarjeta">{formatearPrecio(p.pricePerDay)} / día</Texto>
    </>
  );
}

export default function TarjetaPublicacion({ publicacion: p, onPress, fila }: Props) {
  const { colores } = useTema();
  const etiqueta = `${p.title}, ${formatearPrecio(p.pricePerDay)} por día, ${p.owner.name}, ${p.zone.name}`;

  if (fila) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta}
        style={({ pressed }) => [estilos.fila, { backgroundColor: colores.surface, borderColor: colores.line, opacity: pressed ? 0.85 : 1 }]}>
        <Miniatura foto={p.coverImageUrl ?? undefined} categoria={p.category.name} tam={96} />
        <View style={estilos.info}><Datos p={p} /></View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.tarjeta, { opacity: pressed ? 0.85 : 1 }]}>
      <Miniatura foto={p.coverImageUrl ?? undefined} categoria={p.category.name} />
      <View style={estilos.info}><Datos p={p} /></View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espacio[3], padding: espacio[3], borderRadius: radio.xl, borderWidth: 1, alignItems: 'center' },
  tarjeta: { gap: espacio[2] },
  info: { flex: 1, gap: 4 },
  linea: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espacio[3], rowGap: 2 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
});
