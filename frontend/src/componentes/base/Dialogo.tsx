// Ventana para confirmar una acción (pausar, eliminar…). Funciona igual en celular y en web.
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Boton from './Boton';
import Texto from './Texto';

type Props = {
  visible: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  textoCancelar?: string;
  destructivo?: boolean;
  cargando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
};

export default function Dialogo({
  visible, titulo, mensaje, textoConfirmar, textoCancelar = 'Cancelar', destructivo, cargando, onConfirmar, onCancelar,
}: Props) {
  const { colores } = useTema();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <Pressable style={[estilos.velo, { backgroundColor: colores.scrim }]} onPress={onCancelar} accessibilityLabel="Cerrar">
        <Pressable style={[estilos.caja, { backgroundColor: colores.surface }]} accessibilityViewIsModal>
          <Texto variante="titulo-2" accessibilityRole="header">{titulo}</Texto>
          <Texto color="ink2">{mensaje}</Texto>
          <View style={estilos.botones}>
            <Boton texto={textoCancelar} variante="texto" pequeno onPress={onCancelar} />
            <Boton
              texto={textoConfirmar}
              variante={destructivo ? 'destructivo' : 'principal'}
              pequeno
              cargando={cargando}
              onPress={onConfirmar}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  velo: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio[4] },
  caja: { width: '100%', maxWidth: 420, borderRadius: radio.xl, padding: espacio[6], gap: espacio[3] },
  botones: { flexDirection: 'row', justifyContent: 'flex-end', gap: espacio[2], flexWrap: 'wrap' },
});
