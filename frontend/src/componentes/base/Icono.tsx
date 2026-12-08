// Ícono de línea (Ionicons) con un color del tema
import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { Colores } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export type NombreIcono = ComponentProps<typeof Ionicons>['name'];

type Props = { nombre: NombreIcono; color?: keyof Colores; tam?: number };

export default function Icono({ nombre, color = 'ink', tam = 22 }: Props) {
  const { colores } = useTema();
  return <Ionicons name={nombre} size={tam} color={colores[color]} accessibilityElementsHidden importantForAccessibility="no" />;
}
