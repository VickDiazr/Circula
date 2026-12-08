// Fila de un menú (perfil): ícono, texto y flecha. Se agrupan dentro de una Tarjeta sin relleno.
import { Pressable, StyleSheet } from 'react-native';
import { espacio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';
import Texto from './Texto';

type Props = { texto: string; icono: NombreIcono; onPress: () => void; ultima?: boolean };

export default function FilaMenu({ texto, icono, onPress, ultima }: Props) {
  const { colores } = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={texto}
      style={({ pressed }) => [
        estilos.fila,
        { borderColor: colores.line, borderBottomWidth: ultima ? 0 : 1, backgroundColor: pressed ? colores.tintSoft : 'transparent' },
      ]}
    >
      <Icono nombre={icono} />
      <Texto variante="titulo-3" style={estilos.texto}>{texto}</Texto>
      <Icono nombre="chevron-forward" color="ink2" tam={20} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: toque.principal + 4, paddingHorizontal: espacio[4] },
  texto: { flex: 1 },
});
