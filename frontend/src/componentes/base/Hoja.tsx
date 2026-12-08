// Hoja que sube desde abajo sobre un velo oscuro (reporte, aviso de límite, elegir categoría).
// Accesibilidad: al abrir, el foco pasa al título; el velo no recibe foco y hay un botón Cerrar visible.
import { ComponentRef, ReactNode, useEffect, useRef } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono from './Icono';
import Texto from './Texto';

type Props = { visible: boolean; titulo: string; children: ReactNode; onCerrar: () => void };

export default function Hoja({ visible, titulo, children, onCerrar }: Props) {
  const { colores } = useTema();
  const { bottom } = useSafeAreaInsets();
  const refTitulo = useRef<ComponentRef<typeof Text>>(null);
  const refCerrar = useRef<ComponentRef<typeof View>>(null);

  // Lleva el foco a la hoja cuando termina de subir
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      if (Platform.OS === 'web') refCerrar.current?.focus();
      else if (refTitulo.current) AccessibilityInfo.sendAccessibilityEvent(refTitulo.current, 'focus');
    }, 350);
    return () => clearTimeout(t);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={estilos.flex} behavior="padding">
        <Pressable style={[estilos.velo, { backgroundColor: colores.scrim }]} onPress={onCerrar}
          focusable={false} accessible={false} importantForAccessibility="no-hide-descendants" />
        <View style={[estilos.hoja, { backgroundColor: colores.surface, paddingBottom: bottom + espacio[4] }]} accessibilityViewIsModal>
          <View style={[estilos.asa, { backgroundColor: colores.edge }]} />
          <View style={estilos.cabecera}>
            <Texto ref={refTitulo} variante="titulo-2" accessibilityRole="header" style={estilos.titulo}>{titulo}</Texto>
            <Pressable ref={refCerrar} onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar"
              hitSlop={4} style={estilos.cerrar}>
              <Icono nombre="close" color="ink2" tam={24} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  velo: { flex: 1 },
  hoja: {
    borderTopLeftRadius: radio.sheet, borderTopRightRadius: radio.sheet, maxHeight: '88%',
    width: '100%', maxWidth: 640, alignSelf: 'center',
  },
  asa: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: espacio[3] },
  cabecera: {
    flexDirection: 'row', alignItems: 'center', gap: espacio[2],
    paddingLeft: espacio[4], paddingRight: espacio[2], paddingTop: espacio[2],
  },
  titulo: { flex: 1 },
  cerrar: { width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  contenido: { padding: espacio[4], paddingTop: espacio[2], gap: espacio[3] },
});
