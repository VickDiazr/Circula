// Etiqueta de estado: siempre punto (o aro) y texto; el color solo refuerza.
// Tipos según la tabla de estados del sistema de diseño.
import { StyleSheet, View } from 'react-native';
import { Colores, espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

export type TipoEstado = 'bien' | 'pendiente' | 'actuar' | 'espera' | 'cerrado' | 'fallo';

type Estilo = { texto: keyof Colores; fondo: keyof Colores; punto?: keyof Colores; aro?: boolean };

const estilosEstado: Record<TipoEstado, Estilo> = {
  bien: { texto: 'ink', fondo: 'okTint', punto: 'ok' },
  pendiente: { texto: 'ambarInk', fondo: 'ambarTint', punto: 'star' },
  actuar: { texto: 'ground', fondo: 'ink' },
  espera: { texto: 'ink2', fondo: 'sunken' },
  cerrado: { texto: 'ink2', fondo: 'sunken', punto: 'ink3', aro: true },
  fallo: { texto: 'alertaInk', fondo: 'alertaTint', punto: 'alerta' },
};

export default function EtiquetaEstado({ texto, tipo }: { texto: string; tipo: TipoEstado }) {
  const { colores } = useTema();
  const e = estilosEstado[tipo];
  return (
    <View
      accessible
      accessibilityLabel={'Estado: ' + texto}
      style={[estilos.etiqueta, { backgroundColor: colores[e.fondo] }]}
    >
      {e.punto && (
        <View
          style={[
            estilos.punto,
            e.aro
              ? { borderWidth: 2, borderColor: colores[e.punto] }
              : { backgroundColor: colores[e.punto] },
          ]}
        />
      )}
      <Texto variante="etiqueta" color={e.texto}>{texto}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: espacio[1] + 2,
    paddingHorizontal: espacio[2] + 2,
    paddingVertical: espacio[1],
    borderRadius: radio.pill,
  },
  punto: { width: 8, height: 8, borderRadius: 4 },
});
