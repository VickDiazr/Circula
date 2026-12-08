// Contenedor de pantalla: centrado, con ancho máximo y márgenes del sistema de diseño.
// "formulario" para formularios, perfil y pago; "amplio" para listas.
// Si recibe titulo, muestra la barra superior (con flecha para volver y una acción opcional).
// Si recibe pie, lo deja fijo abajo (botón principal de la pantalla, como en el prototipo).
import { ReactNode, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Encabezado, { AccionEncabezado } from '../base/Encabezado';
import { espacio, margenPie } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { useTamano } from './useTamano';

const anchos = { formulario: 560, amplio: 1104 };

// Espacio libre entre el campo que se escribe y el teclado
const MARGEN_TECLADO = espacio[6];

type Props = {
  children: ReactNode;
  ancho?: keyof typeof anchos;
  desplazable?: boolean;
  titulo?: string;
  volver?: boolean;
  onVolver?: () => void;
  accion?: AccionEncabezado;
  pie?: ReactNode;
  enPestana?: boolean; // dentro de las pestañas la barra inferior ya cubre el borde de abajo
  cubreAbajo?: boolean; // el contenido ya deja el espacio del borde de abajo (tiene su propio pie)
  style?: ViewStyle;
};

// true mientras el teclado está abierto
function useTecladoAbierto() {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', () => setAbierto(true));
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setAbierto(false));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);
  return abierto;
}

export default function Contenedor({
  children, ancho = 'formulario', desplazable = true, titulo, volver = true, onVolver, accion, pie, enPestana, cubreAbajo, style,
}: Props) {
  const { colores } = useTema();
  const { esTablet } = useTamano();
  const { bottom } = useSafeAreaInsets();
  const teclado = useTecladoAbierto();
  const bordes: Edge[] = ['top', 'left', 'right'];
  const margen = esTablet ? espacio[6] : espacio[4];
  const interior = [estilos.interior, { maxWidth: anchos[ancho], padding: margen }, style];
  // Con el teclado abierto el pie se esconde para dejar más espacio a los campos
  const verPie = pie && !teclado;

  return (
    <SafeAreaView edges={bordes} style={[estilos.pantalla, { backgroundColor: colores.ground }]}>
      {titulo && <Encabezado titulo={titulo} volver={volver} onVolver={onVolver} accion={accion} />}
      <KeyboardAvoidingView style={estilos.pantalla} behavior="padding" keyboardVerticalOffset={teclado ? MARGEN_TECLADO : 0}>
        {desplazable ? (
          <ScrollView contentContainerStyle={interior} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={[interior, estilos.fijo]}>{children}</View>
        )}
        {verPie && (
          <View style={[estilos.pie, { backgroundColor: colores.surface, borderColor: colores.line, paddingBottom: margenPie(enPestana ? 0 : bottom) }]}>
            <View style={[estilos.pieInterior, { maxWidth: anchos.formulario }]}>{pie}</View>
          </View>
        )}
        {!verPie && !enPestana && !cubreAbajo && !teclado && <View style={{ height: bottom }} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1 },
  interior: { width: '100%', alignSelf: 'center', gap: espacio[4] },
  fijo: { flex: 1 },
  pie: { borderTopWidth: 1, paddingTop: espacio[4], paddingHorizontal: espacio[4] },
  pieInterior: { width: '100%', alignSelf: 'center', gap: espacio[2] },
});
