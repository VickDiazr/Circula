// Créditos de las fotos de ejemplo (Unsplash)
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Miniatura from '@/componentes/base/Miniatura';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { creditos, PREFIJO } from '@/fotos/ejemplos';
import { espacio } from '@/tema/tema';

// Nombre del archivo de cada foto, en el mismo orden de los créditos
const archivos = ['taladro', 'mezcladora', 'mesas-sillas', 'kit-luces', 'carpa', 'coche-bebe', 'bicicleta', 'proyector'];

export default function Creditos() {
  return (
    <Contenedor titulo="Créditos de las fotos">
      <Texto color="ink2">
        Las fotos de los datos de ejemplo son de Unsplash y se usan con la licencia de Unsplash. Gracias a sus autores.
      </Texto>
      <Tarjeta>
        {creditos.map((c, i) => (
          <View key={c.foto} style={estilos.fila}>
            <Miniatura foto={PREFIJO + archivos[i]} tam={56} />
            <View style={estilos.flex}>
              <Texto variante="titulo-3">{c.objeto}</Texto>
              <Pressable onPress={() => Linking.openURL(c.foto)} accessibilityRole="link" style={estilos.enlace}
                accessibilityLabel={`Foto de ${c.autor} en Unsplash`}>
                <Texto variante="pista" color="brandInk">Foto de {c.autor} en Unsplash</Texto>
              </Pressable>
            </View>
          </View>
        ))}
      </Tarjeta>
      <Pressable onPress={() => Linking.openURL('https://unsplash.com/license')} accessibilityRole="link" style={estilos.enlace}>
        <Texto variante="pista" color="brandInk">Ver la licencia de Unsplash</Texto>
      </Pressable>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1, gap: 2 },
  // Área de toque mínima de 44 px
  enlace: { minHeight: 44, justifyContent: 'center' },
});
