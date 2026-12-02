// HU 5: Crear alquiler (publicación con fotos)
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import { Foto } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Chip from '@/componentes/base/Chip';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import SelectorFotos from '@/fotos/SelectorFotos';
import { espacio } from '@/tema/tema';
import * as validar from '@/utilidades/validaciones';

export default function NuevaPublicacion() {
  const [datos, setDatos] = useState({ nombre: '', descripcion: '', precio: '', zona: '', direccion: '' });
  const [categoria, setCategoria] = useState<number | null>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Al escribir se borra el error de ese campo
  const cambiar = (campo: keyof typeof datos) => (valor: string) => {
    setDatos({ ...datos, [campo]: valor });
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };

  function revisar() {
    const e = {
      nombre: validar.requerido(datos.nombre, 'el nombre del objeto'),
      descripcion: validar.requerido(datos.descripcion, 'una descripción'),
      precio: validar.precio(datos.precio),
      categoria: categoria ? '' : 'Elige una categoría.',
      zona: validar.requerido(datos.zona, 'el barrio y la ciudad'),
      direccion: validar.requerido(datos.direccion, 'la dirección'),
      fotos: fotos.length ? '' : 'Agrega al menos una foto.',
    };
    setErrores(e);
    return validar.sinErrores(e);
  }

  async function publicar() {
    setErrorGeneral('');
    if (!revisar()) return;
    setEnviando(true);
    try {
      await publicaciones.crear({
        name: datos.nombre.trim(),
        description: datos.descripcion.trim(),
        price: validar.textoAPrecio(datos.precio),
        categoryId: categoria!,
        generalLocation: datos.zona.trim(),
        preciseLocation: datos.direccion.trim(),
        images: fotos,
      });
      router.back();
    } catch (e) {
      const limite = esErrorApi(e) && e.codigo === 'PLAN_LIMIT';
      setErrorGeneral(limite ? e.message + ' Pausa otra publicación o cambia de plan.' : mensajeDeError(e));
      setEnviando(false);
    }
  }

  return (
    <Contenedor titulo="Nueva publicación">
      <SelectorFotos fotos={fotos} onCambiar={setFotos} error={errores.fotos}
        pista="Mínimo 1 y máximo 8. JPEG o PNG; las comprimimos y les quitamos la ubicación." />
      <Campo etiqueta="Nombre del objeto" value={datos.nombre} onChangeText={cambiar('nombre')} error={errores.nombre}
        maxLength={50} placeholder="Ej.: Taladro percutor" />
      <Campo etiqueta="Descripción" value={datos.descripcion} onChangeText={cambiar('descripcion')} error={errores.descripcion}
        multiline maxLength={500} style={estilos.area} pista="Qué incluye y en qué estado está." />
      <Campo etiqueta="Precio por día" value={datos.precio} onChangeText={cambiar('precio')} error={errores.precio}
        keyboardType="number-pad" pista="En pesos, sin centavos. Ej.: 25000" />

      <View style={estilos.grupo}>
        <Texto variante="etiqueta-campo">Categoría</Texto>
        <View style={estilos.chips}>
          {publicaciones.categorias.map((c) => (
            <Chip key={c.id} texto={c.name} seleccionado={categoria === c.id} onPress={() => setCategoria(c.id)} />
          ))}
        </View>
        {errores.categoria ? <Texto variante="pista" color="alertaInk">{'⚠ ' + errores.categoria}</Texto> : null}
      </View>

      <Campo etiqueta="Barrio y ciudad" value={datos.zona} onChangeText={cambiar('zona')} error={errores.zona}
        maxLength={50} placeholder="Ej.: Chapinero, Bogotá" pista="Es lo que ven todos." />
      <Campo etiqueta="Dirección exacta" value={datos.direccion} onChangeText={cambiar('direccion')} error={errores.direccion}
        maxLength={50} pista="Solo la ve quien alquila, cuando aceptes su solicitud." />

      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Publicar" onPress={publicar} cargando={enviando} />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  area: { minHeight: 110, textAlignVertical: 'top' },
  grupo: { gap: espacio[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
});
