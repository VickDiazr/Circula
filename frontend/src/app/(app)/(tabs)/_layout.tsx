// Pestañas principales. En celular van abajo; en tablet, a la izquierda (barra lateral).
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/tabs';
import { ComponentProps } from 'react';
import { ColorValue } from 'react-native';
import { useTamano } from '@/componentes/estructura/useTamano';
import { textos } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

type NombreIcono = ComponentProps<typeof Ionicons>['name'];

const icono = (nombre: NombreIcono) =>
  function Icono({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={nombre} color={color as string} size={size} />;
  };

export default function LayoutPestanas() {
  const { colores } = useTema();
  const { esTablet } = useTamano();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: esTablet ? 'left' : 'bottom',
        tabBarVariant: esTablet ? 'material' : 'uikit',
        tabBarActiveTintColor: colores.brandInk,
        tabBarInactiveTintColor: colores.ink2,
        tabBarLabelStyle: { ...textos.etiqueta, fontSize: 12 },
        tabBarLabelPosition: 'below-icon',
        // En tablet es un riel angosto, como en el prototipo
        tabBarStyle: { backgroundColor: colores.surface, borderColor: colores.line, ...(esTablet && { width: 124 }) },
        tabBarItemStyle: esTablet ? { paddingHorizontal: 0 } : undefined,
        sceneStyle: { backgroundColor: colores.ground },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explorar', tabBarIcon: icono('search') }} />
      <Tabs.Screen name="publicaciones" options={{ title: 'Publicaciones', tabBarIcon: icono('pricetags-outline') }} />
      <Tabs.Screen name="solicitudes" options={{ title: 'Solicitudes', tabBarIcon: icono('swap-horizontal') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icono('person-circle-outline') }} />
    </Tabs>
  );
}
