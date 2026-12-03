import { Stack } from 'expo-router';
import { useTema } from '@/tema/TemaContexto';

// Pantallas con sesión: las pestañas y las pantallas que se abren encima de ellas
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function LayoutApp() {
  const { colores } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.ground } }} />;
}
