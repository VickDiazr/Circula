// Fotos de una publicación que se deslizan de lado, con contador de fotos
import { useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, View } from 'react-native';
import Icono from '@/componentes/base/Icono';
import Miniatura from '@/componentes/base/Miniatura';
import Texto from '@/componentes/base/Texto';
import { fuenteFoto } from '@/fotos/ejemplos';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export default function GaleriaFotos({ fotos, nombre, categoria }: { fotos: string[]; nombre: string; categoria?: string }) {
  const { colores } = useTema();
  const [ancho, setAncho] = useState(0);
  const [actual, setActual] = useState(0);

  function alDeslizar(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (ancho) setActual(Math.round(e.nativeEvent.contentOffset.x / ancho));
  }

  if (!fotos.length) return <Miniatura categoria={categoria} />;

  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={[estilos.marco, { backgroundColor: colores.tintSoft }]}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={alDeslizar}
        onScroll={alDeslizar} scrollEventThrottle={100}>
        {fotos.map((uri, i) => (
          <Image key={uri + i} source={fuenteFoto(uri)} style={{ width: ancho, height: (ancho * 3) / 4 }} resizeMode="cover"
            accessibilityLabel={`Foto ${i + 1} de ${fotos.length} de ${nombre}`} />
        ))}
      </ScrollView>
      <View style={[estilos.contador, { backgroundColor: colores.surface }]}>
        <Icono nombre="camera-outline" tam={16} />
        <Texto variante="etiqueta">
          {fotos.length === 1 ? '1 foto' : `${actual + 1} de ${fotos.length} fotos`}
        </Texto>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { borderRadius: radio.xl, overflow: 'hidden', aspectRatio: 4 / 3 },
  contador: {
    position: 'absolute', right: espacio[3], bottom: espacio[3], borderRadius: radio.pill, flexDirection: 'row',
    alignItems: 'center', gap: 4, paddingHorizontal: espacio[3], paddingVertical: espacio[1] + 2,
  },
});
