// Opción en forma de tarjeta con ícono, título, descripción y círculo de selección
// (tipo de cuenta, método de pago)
import { Pressable, StyleSheet, View } from 'react-native';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';
import Texto from './Texto';

type Props = {
  titulo: string;
  descripcion?: string;
  icono: NombreIcono;
  seleccionada: boolean;
  onPress: () => void;
};

export default function OpcionTarjeta({ titulo, descripcion, icono, seleccionada, onPress }: Props) {
  const { colores } = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={descripcion ? `${titulo}. ${descripcion}` : titulo}
      accessibilityState={{ checked: seleccionada }}
      style={[
        estilos.opcion,
        {
          backgroundColor: seleccionada ? colores.tintSoft : colores.surface,
          borderColor: seleccionada ? colores.brand : colores.edge,
          borderWidth: seleccionada ? 2 : 1.5,
        },
      ]}
    >
      <View style={estilos.fila}>
        <Icono nombre={icono} />
        <Texto variante={descripcion ? 'titulo-2' : 'titulo-3'} style={estilos.flex}>{titulo}</Texto>
        {seleccionada ? (
          <View style={[estilos.circulo, { backgroundColor: colores.brand, borderColor: colores.brand }]}>
            <Icono nombre="checkmark" color="onBrand" tam={16} />
          </View>
        ) : (
          <View style={[estilos.circulo, { borderColor: colores.edge }]} />
        )}
      </View>
      {descripcion && <Texto variante="pista" color="ink2">{descripcion}</Texto>}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  opcion: { borderRadius: radio.xl, padding: espacio[4], gap: espacio[2], minHeight: toque.principal, justifyContent: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  circulo: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
