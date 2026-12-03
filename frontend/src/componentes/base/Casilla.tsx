// Casilla de verificación con texto (por ejemplo, aceptar la política de datos)
import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Props = {
  marcada: boolean;
  onCambiar: (marcada: boolean) => void;
  children: ReactNode;
  etiqueta: string; // texto para lectores de pantalla
  error?: string;
};

export default function Casilla({ marcada, onCambiar, children, etiqueta, error }: Props) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio[1] }}>
      <Pressable
        onPress={() => onCambiar(!marcada)}
        accessibilityRole="checkbox"
        accessibilityLabel={etiqueta}
        accessibilityState={{ checked: marcada }}
        style={estilos.fila}
      >
        <View
          style={[
            estilos.caja,
            {
              borderColor: error ? colores.alerta : marcada ? colores.brand : colores.edge,
              backgroundColor: marcada ? colores.brand : colores.surface,
            },
          ]}
        >
          {marcada && <Texto variante="etiqueta" color="onBrand">✓</Texto>}
        </View>
        <View style={estilos.texto}>{children}</View>
      </Pressable>
      {error ? <Texto variante="pista" color="alertaInk">{'⚠ ' + error}</Texto> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], minHeight: toque.minimo },
  caja: { width: 24, height: 24, borderWidth: 2, borderRadius: radio.sm / 2, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1 },
});
