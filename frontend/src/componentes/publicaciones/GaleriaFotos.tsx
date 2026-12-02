// Fotos de una publicación que se deslizan de lado, con contador
import { useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, View } from 'react-native';
import Texto from '@/componentes/base/Texto';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export default function GaleriaFotos({ fotos, nombre }: { fotos: string[]; nombre: string }) {
  const { colores } = useTema();
  const [ancho, setAncho] = useState(0);
  const [actual, setActual] = useState(0);

  function alDeslizar(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (ancho) setActual(Math.round(e.nativeEvent.contentOffset.x / ancho));
  }

  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={[estilos.marco, { backgroundColor: colores.sunken }]}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={alDeslizar}
        onScroll={alDeslizar} scrollEventThrottle={100}>
        {fotos.map((uri, i) => (
          <Image key={uri} source={{ uri }} style={{ width: ancho, aspectRatio: 4 / 3 }}
            accessibilityLabel={`Foto ${i + 1} de ${fotos.length} de ${nombre}`} />
        ))}
      </ScrollView>
      {fotos.length > 1 && (
        <View style={[estilos.contador, { backgroundColor: colores.invBg }]}>
          <Texto variante="etiqueta" color="invInk">{actual + 1} / {fotos.length}</Texto>
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { borderRadius: radio.xl, overflow: 'hidden', aspectRatio: 4 / 3 },
  contador: {
    position: 'absolute', right: espacio[3], bottom: espacio[3], borderRadius: radio.pill,
    paddingHorizontal: espacio[2] + 2, paddingVertical: espacio[1],
  },
});
