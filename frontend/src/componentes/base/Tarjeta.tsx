// Tarjeta: fondo surface con borde fino (sin sombras). Si recibe onPress se puede tocar.
import { ReactNode } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  seleccionada?: boolean;
  style?: ViewStyle;
};

export default function Tarjeta({ children, onPress, accessibilityLabel, seleccionada, style }: Props) {
  const { colores } = useTema();
  const estilo = [
    estilos.tarjeta,
    {
      backgroundColor: colores.surface,
      borderColor: seleccionada ? colores.brandInk : colores.line,
      borderWidth: seleccionada ? 2 : 1,
    },
    style,
  ];

  if (!onPress) return <View style={estilo}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!seleccionada }}
      style={({ pressed }) => [estilo, pressed && { opacity: 0.85 }]}
    >
      {children}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    borderRadius: radio.xl,
    padding: espacio[4],
    gap: espacio[3],
  },
});
