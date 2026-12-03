// Bienvenida: primera pantalla sin sesión
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Boton from '@/componentes/base/Boton';
import Texto from '@/componentes/base/Texto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export default function Bienvenida() {
  const { colores } = useTema();
  return (
    <SafeAreaView style={[estilos.pantalla, { backgroundColor: colores.deep }]}>
      <View style={estilos.contenido}>
        <View style={[estilos.logo, { borderColor: colores.onDeep }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[estilos.punto, { backgroundColor: colores.ambar }]} />
        </View>
        <Texto variante="titulo-bienvenida" color="onDeep" accessibilityRole="header">Alquila cerca de ti</Texto>
        <Texto color="onDeep">
          En Circula las personas y los negocios de tu barrio alquilan lo que tienen y no usan todos los días.
        </Texto>
      </View>
      <View style={estilos.botones}>
        <Boton texto="Crear cuenta" onPress={() => router.push('/registro')} />
        <Boton texto="Ya tengo cuenta" variante="secundario" onPress={() => router.push('/ingresar')} />
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, padding: espacio[6], justifyContent: 'space-between' },
  contenido: { flex: 1, justifyContent: 'center', gap: espacio[4], maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { width: 56, height: 56, borderRadius: 28, borderWidth: 6, borderRightColor: 'transparent', marginBottom: espacio[4] },
  punto: { width: 12, height: 12, borderRadius: 6, position: 'absolute', right: -9, top: 16 },
  botones: { gap: espacio[3], maxWidth: 560, width: '100%', alignSelf: 'center' },
});
