// Botón: principal (menta, uno por pantalla), secundario (borde), destructivo o solo texto
import { ActivityIndicator, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Colores, espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Variante = 'principal' | 'secundario' | 'destructivo' | 'texto';

type Props = {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  pequeno?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
};

// Colores de fondo, borde y texto según la variante
function coloresBoton(variante: Variante, c: Colores) {
  if (variante === 'principal') return { fondo: c.cta, borde: c.cta, texto: 'onCta' as const };
  if (variante === 'secundario') return { fondo: c.surface, borde: c.brandInk, texto: 'brandInk' as const };
  if (variante === 'destructivo') return { fondo: c.surface, borde: c.alerta, texto: 'alertaInk' as const };
  return { fondo: 'transparent', borde: 'transparent', texto: 'brandInk' as const };
}

export default function Boton({
  texto, onPress, variante = 'principal', cargando, deshabilitado, pequeno, accessibilityLabel, style,
}: Props) {
  const { colores } = useTema();
  const inactivo = deshabilitado || cargando;
  const c = coloresBoton(variante, colores);

  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? texto}
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={({ pressed }) => [
        estilos.base,
        {
          minHeight: pequeno ? toque.minimo : toque.principal,
          borderRadius: pequeno ? radio.md : radio.lg,
          backgroundColor: inactivo ? colores.sunken : c.fondo,
          borderColor: inactivo ? colores.sunken : c.borde,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={colores[c.texto]} />
      ) : (
        <Texto variante="boton" color={inactivo ? 'ink2' : c.texto} style={pequeno && { fontSize: 15 }}>
          {texto}
        </Texto>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    borderWidth: 2,
    paddingHorizontal: espacio[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
