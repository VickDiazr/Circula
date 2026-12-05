// Bienvenida: primera pantalla sin sesión (logo en anillo con íconos alrededor, como el prototipo)
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Boton from '@/componentes/base/Boton';
import Icono, { NombreIcono } from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { Colores, espacio, textos } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

const ORBITA = 250;

// Íconos alrededor del logo: posición en grados y color de fondo
const satelites: { icono: NombreIcono; grados: number; fondo: keyof Colores; color: keyof Colores }[] = [
  { icono: 'pricetag-outline', grados: -60, fondo: 'tint', color: 'tintInk' },
  { icono: 'construct-outline', grados: 180, fondo: 'ambar', color: 'onAmbar' },
  { icono: 'storefront-outline', grados: 50, fondo: 'azulTint', color: 'azulInk' },
];

function Logo() {
  const { colores } = useTema();
  const r = ORBITA / 2;
  return (
    <View style={[estilos.orbita, { borderColor: colores.edge }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {satelites.map((s) => {
        const rad = (s.grados * Math.PI) / 180;
        return (
          <View key={s.icono} style={[estilos.satelite, { backgroundColor: colores[s.fondo], left: r + r * Math.cos(rad) - 32, top: r + r * Math.sin(rad) - 32 }]}>
            <Icono nombre={s.icono} color={s.color} tam={28} />
          </View>
        );
      })}
      <View style={estilos.marca}>
        <View style={[estilos.anillo, { borderColor: colores.tint, borderTopColor: 'transparent' }]}>
          <View style={[estilos.punto, { backgroundColor: colores.ambar }]} />
        </View>
        <Texto style={[textos['titulo-bienvenida'], estilos.nombre]} color="onDeep">Circula</Texto>
      </View>
    </View>
  );
}

export default function Bienvenida() {
  const { colores } = useTema();
  return (
    <SafeAreaView style={[estilos.pantalla, { backgroundColor: colores.deep }]}>
      <View style={estilos.contenido}>
        <Logo />
        <Texto variante="titulo-bienvenida" color="onDeep" accessibilityRole="header" style={estilos.centrado}>
          Alquila cerca de ti
        </Texto>
        <Texto color="onDeep" style={estilos.centrado}>
          Negocios y personas de tu zona ponen en alquiler lo que tienen y no usan todos los días.
        </Texto>
      </View>
      <View style={estilos.botones}>
        <Boton texto="Crear cuenta" onPress={() => router.push('/registro')} />
        <Boton texto="Ya tengo cuenta" variante="secundario" onPress={() => router.push('/ingresar')}
          style={{ backgroundColor: 'transparent', borderColor: colores.onDeep }} colorTexto="onDeep" />
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, padding: espacio[6], justifyContent: 'space-between' },
  contenido: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: espacio[4], maxWidth: 560, width: '100%', alignSelf: 'center' },
  orbita: {
    width: ORBITA, height: ORBITA, borderRadius: ORBITA / 2, borderWidth: 1.5, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', marginBottom: espacio[6],
  },
  satelite: { position: 'absolute', width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  marca: { alignItems: 'center', gap: espacio[1] },
  anillo: { width: 56, height: 56, borderRadius: 28, borderWidth: 7, transform: [{ rotate: '35deg' }] },
  punto: { position: 'absolute', width: 12, height: 12, borderRadius: 6, top: -8, right: 2 },
  nombre: { fontSize: 40, lineHeight: 46 },
  centrado: { textAlign: 'center' },
  botones: { gap: espacio[3], maxWidth: 560, width: '100%', alignSelf: 'center' },
});
