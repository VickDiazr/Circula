// Foto del objeto o, si no hay, un ícono de su categoría sobre fondo violeta claro (como el prototipo)
import { useState } from 'react';
import { Image, StyleSheet, View, ViewStyle } from 'react-native';
import { fuenteFoto } from '@/fotos/ejemplos';
import { radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';

const iconosCategoria: Record<string, NombreIcono> = {
  Herramientas: 'construct-outline',
  Eventos: 'people-outline',
  'Deporte y aire libre': 'bicycle-outline',
  'Hogar y estudio': 'home-outline',
};

type Props = { foto?: string; categoria?: string; tam?: number; style?: ViewStyle };

// Sin tam ocupa todo el ancho con proporción 4:3; con tam es un cuadrado
export default function Miniatura({ foto, categoria, tam, style }: Props) {
  const { colores } = useTema();
  const [fallo, setFallo] = useState(false);
  const forma: ViewStyle = tam ? { width: tam, height: tam } : { width: '100%', aspectRatio: 4 / 3 };

  return (
    <View style={[estilos.marco, forma, { backgroundColor: colores.tintSoft }, style]}>
      {foto && !fallo ? (
        // Las URLs tienen firma temporal: si falla, se muestra el ícono
        <Image source={fuenteFoto(foto)} style={estilos.foto} resizeMode="cover" onError={() => setFallo(true)} accessibilityIgnoresInvertColors />
      ) : (
        <Icono nombre={iconosCategoria[categoria ?? ''] ?? 'cube-outline'} color="tintInk" tam={tam ? tam * 0.4 : 36} />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { borderRadius: radio.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  foto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
});
