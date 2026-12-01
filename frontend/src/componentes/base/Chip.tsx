// Chip de filtro o categoría; el elegido va en violeta
import { Pressable, StyleSheet } from 'react-native';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Props = {
  texto: string;
  seleccionado?: boolean;
  onPress: () => void;
};

export default function Chip({ texto, seleccionado, onPress }: Props) {
  const { colores } = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ selected: !!seleccionado }}
      style={[
        estilos.chip,
        {
          backgroundColor: seleccionado ? colores.brand : colores.surface,
          borderColor: seleccionado ? colores.brand : colores.edge,
        },
      ]}
    >
      <Texto variante="etiqueta" color={seleccionado ? 'onBrand' : 'ink'}>{texto}</Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  chip: {
    minHeight: toque.minimo,
    borderWidth: 1.5,
    borderRadius: radio.pill,
    paddingHorizontal: espacio[4],
    justifyContent: 'center',
  },
});
