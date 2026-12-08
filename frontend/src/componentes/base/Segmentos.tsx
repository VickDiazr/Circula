// Control de segmentos (En curso / Historial) o pestañas subrayadas (Enviadas / Recibidas)
import { Pressable, StyleSheet, View } from 'react-native';
import { useLetraGrande } from '@/componentes/estructura/useTamano';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Opcion<T> = { valor: T; texto: string };

type Props<T> = {
  opciones: Opcion<T>[];
  valor: T;
  onCambiar: (valor: T) => void;
  subrayado?: boolean;
};

export default function Segmentos<T extends string>({ opciones, valor, onCambiar, subrayado }: Props<T>) {
  const { colores } = useTema();
  const grande = useLetraGrande(); // con letra grande los segmentos van uno debajo del otro

  if (subrayado) {
    return (
      <View style={[estilos.subrayado, { borderColor: colores.line }]} accessibilityRole="tablist">
        {opciones.map((o) => {
          const activa = o.valor === valor;
          return (
            <Pressable key={o.valor} onPress={() => onCambiar(o.valor)} accessibilityRole="tab"
              accessibilityState={{ selected: activa }} style={estilos.pestana}>
              <Texto variante="titulo-3" color={activa ? 'ink' : 'ink2'}>{o.texto}</Texto>
              <View style={[estilos.linea, { backgroundColor: activa ? colores.brand : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View style={[estilos.caja, grande && estilos.columna, { backgroundColor: colores.sunken }]} accessibilityRole="tablist">
      {opciones.map((o) => {
        const activa = o.valor === valor;
        return (
          <Pressable key={o.valor} onPress={() => onCambiar(o.valor)} accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            style={[estilos.segmento, activa ? { backgroundColor: colores.surface, borderColor: colores.edge } : { backgroundColor: 'transparent' }]}>
            <Texto variante="etiqueta-campo" color={activa ? 'ink' : 'ink2'} style={estilos.centrado}>{o.texto}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  subrayado: { flexDirection: 'row', borderBottomWidth: 1 },
  pestana: { flex: 1, alignItems: 'center', paddingTop: espacio[3], gap: espacio[2], minHeight: toque.minimo },
  linea: { height: 3, width: '75%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  caja: { flexDirection: 'row', borderRadius: radio.lg, padding: 4, gap: 4 },
  columna: { flexDirection: 'column' },
  segmento: {
    flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: toque.minimo,
    borderRadius: radio.md, borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: 4,
  },
  centrado: { textAlign: 'center', alignSelf: 'stretch' },
});
