// Barra superior: flecha para volver (pantallas internas), título y una acción a la derecha
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';
import Texto from './Texto';

export type AccionEncabezado = { texto: string; icono?: NombreIcono; onPress: () => void };

type Props = { titulo: string; volver?: boolean; accion?: AccionEncabezado; onVolver?: () => void };

export default function Encabezado({ titulo, volver = true, accion, onVolver }: Props) {
  const { colores } = useTema();

  function irAtras() {
    if (onVolver) onVolver();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View style={[estilos.barra, { backgroundColor: colores.surface, borderColor: colores.line }]}>
      {volver && (
        <Pressable onPress={irAtras} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={8} style={estilos.volver}>
          <Icono nombre="chevron-back" tam={26} />
        </Pressable>
      )}
      <Texto variante="titulo-2" accessibilityRole="header" numberOfLines={1} style={[estilos.titulo, !volver && estilos.sinVolver]}>
        {titulo}
      </Texto>
      {accion && (
        <Pressable
          onPress={accion.onPress}
          accessibilityRole="button"
          accessibilityLabel={accion.texto}
          style={({ pressed }) => [estilos.accion, { borderColor: colores.brand, opacity: pressed ? 0.8 : 1 }]}
        >
          <Icono nombre={accion.icono ?? 'add'} color="brandInk" tam={20} />
          <Texto variante="boton" color="brandInk" style={estilos.textoAccion}>{accion.texto}</Texto>
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row', alignItems: 'center', gap: espacio[1], minHeight: 60,
    paddingHorizontal: espacio[2], borderBottomWidth: 1,
  },
  volver: { width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, paddingHorizontal: espacio[1] },
  sinVolver: { paddingHorizontal: espacio[2] },
  accion: {
    flexDirection: 'row', alignItems: 'center', gap: espacio[1], minHeight: toque.minimo,
    paddingHorizontal: espacio[3], borderWidth: 1.5, borderRadius: radio.pill, marginRight: espacio[2],
  },
  textoAccion: { fontSize: 15 },
});
