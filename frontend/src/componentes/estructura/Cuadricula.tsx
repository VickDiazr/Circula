// Cuadrícula de tarjetas: 1 columna en celular, 2 en tablet mediana y 3 en expandida
import { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { espacio } from '@/tema/tema';
import { useTamano } from './useTamano';

type Props<T> = {
  datos: T[];
  clave: (item: T) => string;
  render: (item: T) => ReactElement;
  encabezado?: ReactElement;
  vacio?: ReactElement;
  recargando?: boolean;
  onRecargar?: () => void;
};

export default function Cuadricula<T>({ datos, clave, render, encabezado, vacio, recargando, onRecargar }: Props<T>) {
  const { columnas, esTablet } = useTamano();
  const margen = esTablet ? espacio[6] : espacio[4];

  return (
    <FlatList
      // FlatList no deja cambiar numColumns en caliente; la clave lo vuelve a montar
      key={'columnas-' + columnas}
      data={datos}
      numColumns={columnas}
      keyExtractor={clave}
      renderItem={({ item }) => <View style={estilos.celda}>{render(item)}</View>}
      columnWrapperStyle={columnas > 1 ? { gap: espacio[3] } : undefined}
      contentContainerStyle={[estilos.lista, { padding: margen }]}
      ListHeaderComponent={encabezado}
      ListEmptyComponent={vacio}
      refreshing={recargando}
      onRefresh={onRecargar}
    />
  );
}

const estilos = StyleSheet.create({
  lista: { gap: espacio[3], width: '100%', maxWidth: 1104, alignSelf: 'center', flexGrow: 1 },
  celda: { flex: 1 },
});
