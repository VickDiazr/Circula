// Contenedor de pantalla: centrado, con ancho máximo y márgenes del sistema de diseño.
// "formulario" para formularios, perfil y pago; "amplio" para listas.
// Si recibe titulo, muestra la barra superior con botón para volver.
import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import Encabezado from '../base/Encabezado';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { useTamano } from './useTamano';

const anchos = { formulario: 560, amplio: 1104 };

type Props = {
  children: ReactNode;
  ancho?: keyof typeof anchos;
  desplazable?: boolean;
  titulo?: string;
  volver?: boolean;
  enPestana?: boolean; // dentro de las pestañas la barra inferior ya cubre el borde de abajo
  style?: ViewStyle;
};

export default function Contenedor({
  children, ancho = 'formulario', desplazable = true, titulo, volver = true, enPestana, style,
}: Props) {
  const { colores } = useTema();
  const { esTablet } = useTamano();
  const bordes: Edge[] = enPestana ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom'];
  const interior = [
    estilos.interior,
    { maxWidth: anchos[ancho], padding: esTablet ? espacio[6] : espacio[4] },
    style,
  ];

  return (
    <SafeAreaView edges={bordes} style={[estilos.pantalla, { backgroundColor: colores.ground }]}>
      {titulo && <Encabezado titulo={titulo} volver={volver} />}
      <KeyboardAvoidingView style={estilos.pantalla} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {desplazable ? (
          <ScrollView contentContainerStyle={interior} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={[interior, estilos.fijo]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1 },
  interior: { width: '100%', alignSelf: 'center', gap: espacio[4] },
  fijo: { flex: 1 },
});
