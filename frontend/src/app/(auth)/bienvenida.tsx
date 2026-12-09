// Bienvenida: primera pantalla sin sesión (logo en anillo con íconos alrededor, como el prototipo).
// Los íconos giran despacio alrededor del logo; se quedan quietos con alto contraste o si el sistema pide reducir el movimiento.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Boton from '@/componentes/base/Boton';
import Icono, { NombreIcono } from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { Colores, espacio, textos } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

const ORBITA = 250;
const VUELTA_MS = 40000; // una vuelta cada 40 segundos, como el prototipo

// Íconos alrededor del logo: posición en grados y color de fondo
const satelites: { icono: NombreIcono; grados: number; fondo: keyof Colores; color: keyof Colores }[] = [
  { icono: 'pricetag-outline', grados: -60, fondo: 'tint', color: 'tintInk' },
  { icono: 'construct-outline', grados: 180, fondo: 'ambar', color: 'onAmbar' },
  { icono: 'storefront-outline', grados: 50, fondo: 'azulTint', color: 'azulInk' },
];

// Valor de 0 a 1 que se repite mientras la animación esté permitida
function useGiro() {
  const { nombre } = useTema();
  const [giro] = useState(() => new Animated.Value(0));
  const [reducir, setReducir] = useState(true);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir).catch(() => setReducir(false));
  }, []);

  useEffect(() => {
    if (reducir || nombre !== 'claro') return;
    const vuelta = Animated.loop(
      Animated.timing(giro, { toValue: 1, duration: VUELTA_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
    );
    vuelta.start();
    return () => vuelta.stop();
  }, [giro, reducir, nombre]);

  return giro;
}

function Logo() {
  const { colores } = useTema();
  const giro = useGiro();
  const r = ORBITA / 2;
  // La órbita gira hacia un lado y cada ícono hacia el otro, para que no se volteen
  const derecha = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const izquierda = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] });
  return (
    <View style={[estilos.orbita, { borderColor: colores.edge }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: derecha }] }]}>
        {satelites.map((s) => {
          const rad = (s.grados * Math.PI) / 180;
          return (
            <Animated.View key={s.icono} style={[estilos.satelite, {
              backgroundColor: colores[s.fondo], left: r + r * Math.cos(rad) - 32, top: r + r * Math.sin(rad) - 32,
              transform: [{ rotate: izquierda }],
            }]}>
              <Icono nombre={s.icono} color={s.color} tam={28} />
            </Animated.View>
          );
        })}
      </Animated.View>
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
