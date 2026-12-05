// Acción de texto con ícono (Pausar, Activar, Eliminar), como en las tarjetas del prototipo
import { Pressable, StyleSheet } from 'react-native';
import { espacio, toque } from '@/tema/tema';
import Icono, { NombreIcono } from './Icono';
import Texto from './Texto';

type Props = { texto: string; icono: NombreIcono; onPress: () => void; peligro?: boolean; accessibilityLabel?: string; deshabilitado?: boolean };

export default function BotonTexto({ texto, icono, onPress, peligro, accessibilityLabel, deshabilitado }: Props) {
  const color = peligro ? 'alertaInk' : 'brandInk';
  return (
    <Pressable onPress={onPress} disabled={deshabilitado} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? texto}
      accessibilityState={{ disabled: !!deshabilitado }} hitSlop={6}
      style={({ pressed }) => [estilos.boton, { opacity: deshabilitado ? 0.4 : pressed ? 0.7 : 1 }]}>
      <Icono nombre={icono} color={color} tam={18} />
      <Texto variante="boton" color={color} style={estilos.texto}>{texto}</Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: { flexDirection: 'row', alignItems: 'center', gap: espacio[1] + 2, minHeight: toque.minimo, paddingRight: espacio[3] },
  texto: { fontSize: 15 },
});
