// Botón: principal (menta, uno por pantalla), secundario (borde), destructivo, suave (fondo lila) o solo texto
import { ActivityIndicator, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Colores, espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Variante = 'principal' | 'secundario' | 'destructivo' | 'suave' | 'texto';

type Props = {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  pequeno?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  colorTexto?: keyof Colores; // para botones sobre fondo oscuro
};

// Colores de fondo, borde y texto según la variante
function coloresBoton(variante: Variante, c: Colores): { fondo: string; borde: string; texto: keyof Colores } {
  if (variante === 'principal') return { fondo: c.cta, borde: c.cta, texto: 'onCta' as const };
  if (variante === 'secundario') return { fondo: c.surface, borde: c.brandInk, texto: 'brandInk' as const };
  if (variante === 'suave') return { fondo: c.sunken, borde: c.sunken, texto: 'ink2' as const };
  if (variante === 'destructivo') return { fondo: c.surface, borde: c.alerta, texto: 'alertaInk' as const };
  return { fondo: 'transparent', borde: 'transparent', texto: 'brandInk' as const };
}

export default function Boton({
  texto, onPress, variante = 'principal', cargando, deshabilitado, pequeno, accessibilityLabel, style, colorTexto,
}: Props) {
  const { colores } = useTema();
  const inactivo = deshabilitado || cargando;
  const c = coloresBoton(variante, colores);
  if (colorTexto) c.texto = colorTexto;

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
    borderWidth: 1.5,
    paddingHorizontal: espacio[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
