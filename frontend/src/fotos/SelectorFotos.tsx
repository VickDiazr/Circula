// Selector de fotos: cámara o galería, miniaturas con botón para quitar.
// Cada foto pasa por prepararFoto (JPEG, <= 1 MB, sin EXIF).
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { MAX_FOTOS } from '@/api/config';
import { Foto } from '@/api/tipos';
import Boton from '@/componentes/base/Boton';
import Hoja from '@/componentes/base/Hoja';
import Icono from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { prepararFoto } from './prepararFoto';

type Props = {
  fotos: Foto[];
  onCambiar: (fotos: Foto[]) => void;
  maximo?: number;
  etiqueta?: string;
  pista?: string;
  error?: string;
};

export default function SelectorFotos({ fotos, onCambiar, maximo = MAX_FOTOS, etiqueta = 'Fotos', pista, error }: Props) {
  const { colores } = useTema();
  const [preparando, setPreparando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [elegir, setElegir] = useState(false);
  const faltan = maximo - fotos.length;

  // En web solo hay galería; en el celular se pregunta si cámara o galería
  function tocarAgregar() {
    if (Platform.OS === 'web') agregar('galeria');
    else setElegir(true);
  }

  async function agregar(origen: 'camara' | 'galeria') {
    setElegir(false);
    setAviso('');
    const permiso = origen === 'camara'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setAviso(origen === 'camara'
        ? 'Sin permiso para usar la cámara. Actívalo en los ajustes del celular.'
        : 'Sin permiso para ver tus fotos. Actívalo en los ajustes del celular.');
      return;
    }

    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
    const resultado = origen === 'camara'
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync({ ...opciones, allowsMultipleSelection: true, selectionLimit: faltan });
    if (resultado.canceled) return;

    setPreparando(true);
    const nuevas: Foto[] = [];
    for (const asset of resultado.assets.slice(0, faltan)) {
      try {
        nuevas.push(await prepararFoto(asset, fotos.length + nuevas.length + 1));
      } catch (e) {
        setAviso((e as Error).message);
      }
    }
    setPreparando(false);
    onCambiar([...fotos, ...nuevas]);
  }

  function quitar(indice: number) {
    onCambiar(fotos.filter((_, i) => i !== indice));
  }

  const mensaje = error || aviso;

  return (
    <View style={estilos.contenedor}>
      <Texto variante="etiqueta-campo">{etiqueta}</Texto>

      <View style={estilos.miniaturas}>
        {fotos.map((foto, i) => (
          <View key={foto.uri} style={[estilos.miniatura, { borderColor: colores.line }]}>
            <Image source={{ uri: foto.uri }} style={estilos.imagen} accessibilityLabel={`Foto ${i + 1}`} />
            <Pressable
              onPress={() => quitar(i)}
              accessibilityRole="button"
              accessibilityLabel={`Quitar foto ${i + 1}`}
              hitSlop={8}
              style={[estilos.quitar, { backgroundColor: colores.invBg }]}
            >
              <Texto variante="etiqueta" color="invInk">✕</Texto>
            </Pressable>
          </View>
        ))}
        {preparando && (
          <View style={[estilos.miniatura, estilos.centro, { borderColor: colores.line, backgroundColor: colores.sunken }]}>
            <ActivityIndicator color={colores.brandInk} accessibilityLabel="Preparando foto" />
          </View>
        )}
        {faltan > 0 && !preparando && (
          <Pressable onPress={tocarAgregar} accessibilityRole="button" accessibilityLabel="Agregar fotos"
            style={({ pressed }) => [estilos.miniatura, estilos.centro, estilos.agregar,
              { borderColor: error ? colores.alerta : colores.edge, opacity: pressed ? 0.7 : 1 }]}>
            <Icono nombre="add" color="brandInk" tam={30} />
          </Pressable>
        )}
      </View>

      <Texto variante="pista" color="ink2">
        {fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'} de {maximo} como máximo. {pista ?? 'Cada foto pesa hasta 1 MB.'}
      </Texto>

      <Hoja visible={elegir} titulo="Agregar fotos" onCerrar={() => setElegir(false)}>
        <Boton texto="Tomar foto" variante="secundario" onPress={() => agregar('camara')} />
        <Boton texto="Elegir de la galería" variante="secundario" onPress={() => agregar('galeria')} />
        <Boton texto="Cancelar" variante="texto" onPress={() => setElegir(false)} />
      </Hoja>

      {mensaje ? (
        <Texto variante="pista" color="alertaInk" accessibilityLiveRegion="polite">{'⚠ ' + mensaje}</Texto>
      ) : null}
    </View>
  );
}

const LADO = 88;

const estilos = StyleSheet.create({
  contenedor: { gap: espacio[2] },
  miniaturas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  miniatura: { width: LADO, height: LADO, borderRadius: radio.md, borderWidth: 1, overflow: 'hidden' },
  imagen: { width: '100%', height: '100%' },
  centro: { alignItems: 'center', justifyContent: 'center' },
  quitar: {
    position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: radio.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  agregar: { borderStyle: 'dashed', borderWidth: 1.5 },
});
