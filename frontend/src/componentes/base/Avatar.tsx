// Inicial del nombre en un círculo (persona) o en un cuadrado oscuro (negocio)
import { StyleSheet, View } from 'react-native';
import { radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

export default function Avatar({ nombre, negocio, tam = 48 }: { nombre: string; negocio?: boolean; tam?: number }) {
  const { colores } = useTema();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        estilos.avatar,
        {
          width: tam, height: tam, borderRadius: negocio ? (tam > 60 ? radio.sheet : radio.md) : tam / 2,
          backgroundColor: negocio ? colores.deep : colores.sunken,
        },
      ]}
    >
      <Texto variante="titulo-2" color={negocio ? 'onDeep' : 'ink'} style={{ fontSize: tam * 0.42, lineHeight: tam * 0.55 }}>
        {nombre.trim().charAt(0).toUpperCase()}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
});
