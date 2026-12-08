// Lista y detalle: en tablet van lado a lado; en celular se ve uno a la vez
// (si hay detalle se muestra con botón para volver a la lista).
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Boton from '../base/Boton';
import Texto from '../base/Texto';
import { useTamano } from './useTamano';

type Props = {
  lista: ReactNode;
  detalle: ReactNode | null;
  onCerrarDetalle: () => void;
  textoSinDetalle?: string;
};

export default function ListaDetalle({ lista, detalle, onCerrarDetalle, textoSinDetalle }: Props) {
  const { colores } = useTema();
  const { ladoALado } = useTamano();

  if (!ladoALado) {
    if (!detalle) return <View style={estilos.flex}>{lista}</View>;
    return (
      <View style={estilos.flex}>
        <View style={estilos.volver}>
          <Boton texto="← Volver" variante="texto" pequeno onPress={onCerrarDetalle} accessibilityLabel="Volver a la lista" />
        </View>
        <View style={estilos.flex}>{detalle}</View>
      </View>
    );
  }

  return (
    <View style={estilos.fila}>
      <View style={[estilos.lista, { borderColor: colores.line }]}>{lista}</View>
      <View style={estilos.detalle}>
        {detalle ?? (
          <View style={estilos.sinDetalle}>
            <Texto color="ink3">{textoSinDetalle ?? 'Elige un elemento de la lista para ver el detalle.'}</Texto>
          </View>
        )}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  volver: { alignItems: 'flex-start', paddingHorizontal: espacio[2] },
  fila: { flex: 1, flexDirection: 'row' },
  lista: { flex: 2, borderRightWidth: 1 },
  detalle: { flex: 3 },
  sinDetalle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio[6] },
});
