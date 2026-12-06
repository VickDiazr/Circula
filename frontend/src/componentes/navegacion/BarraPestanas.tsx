// Barra de pestañas del prototipo: íconos de línea, la activa en una píldora violeta
// y un número rojo con las solicitudes que esperan algo de ti.
// En celular va abajo; en tablet es un riel a la izquierda.
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icono, { NombreIcono } from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { useTamano } from '@/componentes/estructura/useTamano';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export type Pestana = { ruta: string; titulo: string; icono: NombreIcono; contador?: number };

type Props = BottomTabBarProps & { pestanas: Pestana[] };

export default function BarraPestanas({ state, navigateToTab, pestanas }: Props) {
  const { colores } = useTema();
  const { esTablet } = useTamano();
  const margenes = useSafeAreaInsets();
  const actual = state.routes[state.index]?.name;

  function ir(ruta: string) {
    const destino = state.routes.find((r) => r.name === ruta);
    if (!destino) return;
    if (actual !== ruta) navigateToTab(destino.key);
  }

  return (
    <View
      accessibilityRole="tablist"
      style={[
        esTablet ? estilos.riel : estilos.barra,
        { backgroundColor: colores.surface, borderColor: colores.line },
        esTablet ? { paddingTop: margenes.top + espacio[6], paddingLeft: margenes.left } : { paddingBottom: margenes.bottom + espacio[1] },
      ]}
    >
      {pestanas.map((p) => {
        const activa = p.ruta === actual;
        const etiqueta = p.contador ? `${p.titulo}, ${p.contador} pendientes` : p.titulo;
        return (
          <Pressable key={p.ruta} onPress={() => ir(p.ruta)} accessibilityRole="tab" accessibilityLabel={etiqueta}
            accessibilityState={{ selected: activa }} style={esTablet ? estilos.itemRiel : estilos.item}>
            <View style={[estilos.pildora, { backgroundColor: activa ? colores.brand : 'transparent' }]}>
              <Icono nombre={p.icono} color={activa ? 'onBrand' : 'ink2'} tam={22} />
              {!!p.contador && (
                <View style={[estilos.contador, { backgroundColor: colores.alerta, borderColor: colores.surface }]}>
                  <Texto variante="etiqueta" color="onAlerta" style={estilos.numero} maxFontSizeMultiplier={1.3}>{p.contador > 9 ? '9+' : p.contador}</Texto>
                </View>
              )}
            </View>
            <Texto variante="etiqueta" color={activa ? 'ink' : 'ink2'} numberOfLines={1} style={estilos.texto} maxFontSizeMultiplier={1.3}>
              {p.titulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', borderTopWidth: 1, paddingTop: espacio[2] },
  riel: { width: 112, borderRightWidth: 1, gap: espacio[4], alignItems: 'center' },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 56 },
  itemRiel: { alignItems: 'center', gap: 4, minHeight: 56, width: '100%' },
  // Radio = mitad del alto. El fondo siempre existe (transparente si no está activa):
  // en Android, si el fondo aparece después de dibujarse, se pierde el redondeo
  pildora: { width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  contador: {
    position: 'absolute', top: -7, right: 2, minWidth: 22, height: 22, borderRadius: 11, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  numero: { fontSize: 12, lineHeight: 15 },
  texto: { fontSize: 12 },
});
