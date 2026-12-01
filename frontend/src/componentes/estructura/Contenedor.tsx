// Contenedor de pantalla: centrado, con ancho máximo y márgenes del sistema de diseño.
// "formulario" para formularios, perfil y pago; "amplio" para listas.
import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { useTamano } from './useTamano';

const anchos = { formulario: 560, amplio: 1104 };

type Props = {
  children: ReactNode;
  ancho?: keyof typeof anchos;
  desplazable?: boolean;
  style?: ViewStyle;
};

export default function Contenedor({ children, ancho = 'formulario', desplazable = true, style }: Props) {
  const { colores } = useTema();
  const { esTablet } = useTamano();
  const interior = [
    estilos.interior,
    { maxWidth: anchos[ancho], padding: esTablet ? espacio[6] : espacio[4] },
    style,
  ];

  return (
    <SafeAreaView style={[estilos.pantalla, { backgroundColor: colores.ground }]}>
      {desplazable ? (
        <ScrollView contentContainerStyle={interior} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[interior, estilos.fijo]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1 },
  interior: { width: '100%', alignSelf: 'center', gap: espacio[4] },
  fijo: { flex: 1 },
});
