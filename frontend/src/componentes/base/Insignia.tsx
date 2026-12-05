// Etiqueta pequeña: "Alquiler" (violeta con ícono) o texto suave (categoría, plan)
import { StyleSheet, View } from 'react-native';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';
import Texto from './Texto';

type Props = { texto: string; icono?: NombreIcono; tipo?: 'violeta' | 'suave' | 'fuerte' };

export default function Insignia({ texto, icono, tipo = 'violeta' }: Props) {
  const { colores } = useTema();
  const fondo = tipo === 'violeta' ? colores.tint : tipo === 'fuerte' ? colores.brand : colores.sunken;
  const color = tipo === 'violeta' ? 'tintInk' : tipo === 'fuerte' ? 'onBrand' : 'ink2';
  return (
    <View style={[estilos.insignia, { backgroundColor: fondo }]}>
      {icono && <Icono nombre={icono} color={color} tam={14} />}
      <Texto variante="etiqueta" color={color}>{texto}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  insignia: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: espacio[1],
    paddingHorizontal: espacio[2] + 2, paddingVertical: 3, borderRadius: radio.pill,
  },
});
