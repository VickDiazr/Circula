// Mensaje dentro de la pantalla: error, éxito o información. Siempre con ícono y texto.
import { StyleSheet, View } from 'react-native';
import { Colores, espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Tipo = 'error' | 'exito' | 'info';

const estilosAviso: Record<Tipo, { fondo: keyof Colores; texto: keyof Colores; icono: string }> = {
  error: { fondo: 'alertaTint', texto: 'alertaInk', icono: '⚠' },
  exito: { fondo: 'okTint', texto: 'ink', icono: '✓' },
  info: { fondo: 'tintSoft', texto: 'tintInk', icono: 'ℹ' },
};

export default function Aviso({ tipo, texto }: { tipo: Tipo; texto: string }) {
  const { colores } = useTema();
  const e = estilosAviso[tipo];
  return (
    <View
      accessibilityRole={tipo === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[estilos.aviso, { backgroundColor: colores[e.fondo] }]}
    >
      <Texto variante="titulo-3" color={e.texto}>{e.icono}</Texto>
      <Texto color={e.texto} style={estilos.texto}>{texto}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: { flexDirection: 'row', gap: espacio[2], padding: espacio[3], borderRadius: radio.md, alignItems: 'flex-start' },
  texto: { flex: 1 },
});
