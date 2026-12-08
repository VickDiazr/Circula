// Avance del alquiler: lista de pasos con punto (hecho, actual o pendiente) y línea vertical
import { StyleSheet, View } from 'react-native';
import Icono from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export type Paso = { titulo: string; detalle?: string; estado: 'hecho' | 'actual' | 'pendiente' | 'fallo' };

export default function LineaTiempo({ pasos }: { pasos: Paso[] }) {
  const { colores } = useTema();
  return (
    <View>
      {pasos.map((p, i) => {
        const ultimo = i === pasos.length - 1;
        let punto;
        if (p.estado === 'hecho') {
          punto = <View style={[estilos.punto, { backgroundColor: colores.brand }]}><Icono nombre="checkmark" color="onBrand" tam={16} /></View>;
        } else if (p.estado === 'fallo') {
          punto = <View style={[estilos.punto, { backgroundColor: colores.alerta }]}><Icono nombre="close" color="onAlerta" tam={16} /></View>;
        } else if (p.estado === 'actual') {
          punto = <View style={[estilos.punto, estilos.borde, { borderColor: colores.brand }]}><Icono nombre="time-outline" color="brandInk" tam={16} /></View>;
        } else {
          punto = <View style={[estilos.punto, estilos.borde, { borderColor: colores.line, backgroundColor: colores.surface }]} />;
        }
        return (
          <View key={p.titulo} style={estilos.fila} accessible
            accessibilityLabel={`${p.titulo}: ${p.estado === 'hecho' ? 'listo' : p.estado === 'actual' ? 'siguiente paso' : p.estado === 'fallo' ? 'no se completó' : 'pendiente'}${p.detalle ? ', ' + p.detalle : ''}`}>
            <View style={estilos.columna}>
              {punto}
              {!ultimo && <View style={[estilos.linea, { backgroundColor: colores.line }]} />}
            </View>
            <View style={estilos.texto}>
              <Texto variante="etiqueta-campo" color={p.estado === 'pendiente' ? 'ink2' : 'ink'}>{p.titulo}</Texto>
              {!!p.detalle && <Texto variante="pista" color="ink2">{p.detalle}</Texto>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espacio[3] },
  columna: { alignItems: 'center', width: 26 },
  punto: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  borde: { borderWidth: 2 },
  linea: { width: 2, flex: 1, minHeight: 18 },
  texto: { flex: 1, paddingBottom: espacio[4], gap: 2, paddingTop: 2 },
});
