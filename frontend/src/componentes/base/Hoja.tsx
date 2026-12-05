// Hoja que sube desde abajo sobre un velo oscuro (reporte, aviso de límite, elegir categoría)
import { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Props = { visible: boolean; titulo: string; children: ReactNode; onCerrar: () => void };

export default function Hoja({ visible, titulo, children, onCerrar }: Props) {
  const { colores } = useTema();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={estilos.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[estilos.velo, { backgroundColor: colores.scrim }]} onPress={onCerrar} accessibilityLabel="Cerrar" />
        <View style={[estilos.hoja, { backgroundColor: colores.surface, paddingBottom: bottom + espacio[4] }]} accessibilityViewIsModal>
          <View style={[estilos.asa, { backgroundColor: colores.edge }]} />
          <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
            <Texto variante="titulo-2" accessibilityRole="header">{titulo}</Texto>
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
  contenido: { padding: espacio[4], gap: espacio[3] },
});
