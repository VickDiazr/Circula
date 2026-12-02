import { Stack } from 'expo-router';
import { useTema } from '@/tema/TemaContexto';

// La primera pantalla sin sesión es la bienvenida
export const unstable_settings = { initialRouteName: 'bienvenida' };

export default function LayoutCuenta() {
  const { colores } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.ground } }} />;
}
