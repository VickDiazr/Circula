import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular';
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SesionProveedor, useSesion } from '@/sesion/SesionContexto';
import { TemaProveedor, useTema } from '@/tema/TemaContexto';

// La pantalla de carga (logo sobre violeta) sigue hasta tener fuentes y sesión
SplashScreen.preventAutoHideAsync().catch(() => {});

// Sin sesión solo se ve el grupo (auth); con sesión, el grupo (app)
function Navegacion() {
  const { colores } = useTema();
  const { perfil, listo } = useSesion();
  useEffect(() => {
    if (listo) SplashScreen.hideAsync().catch(() => {});
  }, [listo]);
  if (!listo) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.ground } }}>
        <Stack.Protected guard={!perfil}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!perfil}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function Layout() {
  const [cargadas, error] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_700Bold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  // Si las fuentes fallan se sigue con las del sistema
  if (!cargadas && !error) return null;

  return (
    <SafeAreaProvider>
      <TemaProveedor>
        <SesionProveedor>
          <Navegacion />
        </SesionProveedor>
      </TemaProveedor>
    </SafeAreaProvider>
  );
}
