// Texto con los estilos tipográficos del sistema de diseño
import { ComponentRef, Ref } from 'react';
import { Text, TextProps } from 'react-native';
import { Colores, NombreTexto, textos } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

type Props = TextProps & {
  variante?: NombreTexto;
  color?: keyof Colores;
  ref?: Ref<ComponentRef<typeof Text>>;
};

export default function Texto({ variante = 'cuerpo', color = 'ink', style, ...resto }: Props) {
  const { colores } = useTema();
  return <Text style={[textos[variante], { color: colores[color] }, style]} {...resto} />;
}
