// Barra superior de las pantallas internas: botón para volver y título
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { espacio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

export default function Encabezado({ titulo, volver = true }: { titulo: string; volver?: boolean }) {
  const { colores } = useTema();

  function irAtras() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View style={[estilos.barra, { backgroundColor: colores.surface, borderColor: colores.line }]}>
      {volver && (
        <Pressable onPress={irAtras} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={8} style={estilos.volver}>
          <Texto variante="titulo-2" color="brandInk">←</Texto>
        </Pressable>
      )}
      <Texto variante="titulo-2" accessibilityRole="header" numberOfLines={1} style={estilos.titulo}>{titulo}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row', alignItems: 'center', gap: espacio[2], minHeight: 56,
    paddingHorizontal: espacio[2], borderBottomWidth: 1,
  },
  volver: { width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, paddingHorizontal: espacio[2] },
});
