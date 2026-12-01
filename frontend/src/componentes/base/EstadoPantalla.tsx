// Estados comunes de una pantalla o lista: cargando, error y vacío
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Boton from './Boton';
import Texto from './Texto';

type Props =
  | { tipo: 'cargando'; mensaje?: string }
  | { tipo: 'error'; mensaje: string; onReintentar?: () => void }
  | { tipo: 'vacio'; titulo: string; mensaje?: string; accion?: { texto: string; onPress: () => void } };

export default function EstadoPantalla(props: Props) {
  const { colores } = useTema();

  if (props.tipo === 'cargando') {
    return (
      <View style={estilos.centro} accessibilityRole="progressbar" accessibilityLabel={props.mensaje ?? 'Cargando'}>
        <ActivityIndicator size="large" color={colores.brandInk} />
        <Texto color="ink2">{props.mensaje ?? 'Cargando…'}</Texto>
      </View>
    );
  }

  if (props.tipo === 'error') {
    return (
      <View style={estilos.centro} accessibilityRole="alert">
        <Texto variante="titulo-2" color="alertaInk">⚠ No se pudo cargar</Texto>
        <Texto color="ink2" style={estilos.texto}>{props.mensaje}</Texto>
        {props.onReintentar && (
          <Boton texto="Reintentar" variante="secundario" pequeno onPress={props.onReintentar} />
        )}
      </View>
    );
  }

  return (
    <View style={estilos.centro}>
      <Texto variante="titulo-2">{props.titulo}</Texto>
      {props.mensaje && <Texto color="ink2" style={estilos.texto}>{props.mensaje}</Texto>}
      {props.accion && <Boton texto={props.accion.texto} pequeno onPress={props.accion.onPress} />}
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espacio[3], padding: espacio[6] },
  texto: { textAlign: 'center' },
});
