// HU 5: Crear alquiler (publicación con fotos)
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import { Foto, ListingDetail } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Resultado from '@/componentes/base/Resultado';
import Selector from '@/componentes/base/Selector';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import SelectorFotos from '@/fotos/SelectorFotos';
import { espacio } from '@/tema/tema';
import { useCatalogos } from '@/utilidades/useCatalogos';
import * as validar from '@/utilidades/validaciones';

export default function NuevaPublicacion() {
  const { categorias, zonas } = useCatalogos();
  const [datos, setDatos] = useState({ nombre: '', descripcion: '', precio: '', direccion: '' });
  const [categoria, setCategoria] = useState<number | null>(null);
  const [zona, setZona] = useState<number | null>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [creada, setCreada] = useState<ListingDetail | null>(null);

  // Al escribir se borra el error de ese campo
  const cambiar = (campo: keyof typeof datos) => (valor: string) => {
    setDatos({ ...datos, [campo]: valor });
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };

  function revisar() {
    const e = {
      nombre: validar.requerido(datos.nombre, 'el título'),
      categoria: categoria ? '' : 'Elige una categoría.',
      descripcion: validar.requerido(datos.descripcion, 'una descripción'),
      fotos: fotos.length ? '' : 'Agrega al menos una foto.',
      precio: validar.precio(datos.precio),
      zona: zona ? '' : 'Elige una zona.',
      direccion: validar.requerido(datos.direccion, 'la dirección'),
    };
    setErrores(e);
    return validar.sinErrores(e);
  }

  async function publicar() {
    setErrorGeneral('');
    if (!revisar()) {
      setErrorGeneral('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    try {
      setCreada(await publicaciones.crear({
        title: datos.nombre.trim(),
        description: datos.descripcion.trim(),
        pricePerDay: validar.textoAPrecio(datos.precio),
        categoryId: categoria!,
        zoneId: zona!,
        pickupAddress: datos.direccion.trim(),
        images: fotos,
      }));
    } catch (e) {
      const limite = esErrorApi(e) && e.codigo === 'PLAN_LIMIT';
      setErrorGeneral(limite ? e.message + ' Pausa otra publicación o cambia de plan.' : mensajeDeError(e));
    }
    setEnviando(false);
  }

  if (creada) {
    return (
      <Resultado titulo="¡Publicación lista!" mensaje={`"${creada.title}" ya aparece en Explorar para las personas de tu zona.`}
        acciones={
          <>
            <Boton texto="Ver mis publicaciones" onPress={() => router.back()} />
            <Boton texto="Ver la publicación" variante="texto" onPress={() => router.replace(`/publicacion/${creada.id}`)} />
          </>
        } />
    );
  }

  const pie = (
    <>
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Publicar" onPress={publicar} cargando={enviando} />
    </>
  );

  return (
    <Contenedor titulo="Nueva publicación" pie={pie}>
      <Texto variante="titulo-2" accessibilityRole="header">¿Qué alquilas?</Texto>
      <Campo etiqueta="Título" value={datos.nombre} onChangeText={cambiar('nombre')} error={errores.nombre}
        maxLength={50} placeholder="Ej. Taladro percutor con maletín" />

      <View style={estilos.grupo}>
        <Texto variante="etiqueta-campo">Categoría</Texto>
        <Selector etiqueta="Categoría" ancho opciones={categorias.map((c) => ({ valor: c.id, texto: c.name }))} valor={categoria} error={!!errores.categoria}
          onCambiar={(c) => { setCategoria(c); setErrores({ ...errores, categoria: '' }); }} />
        {errores.categoria ? <Texto variante="pista" color="alertaInk">{'⚠ ' + errores.categoria}</Texto> : null}
      </View>

      <Campo etiqueta="Descripción" value={datos.descripcion} onChangeText={cambiar('descripcion')} error={errores.descripcion}
        multiline maxLength={500} style={estilos.area} placeholder="Estado, qué incluye y cómo se usa" />
      <SelectorFotos fotos={fotos} onCambiar={(f) => { setFotos(f); setErrores({ ...errores, fotos: '' }); }} error={errores.fotos}
        pista="Cada foto pesa hasta 1 MB; les quitamos la ubicación." />
      <Campo etiqueta="Precio por día (COP)" value={datos.precio} onChangeText={cambiar('precio')} error={errores.precio}
        keyboardType="number-pad" placeholder="Ej. 50000" />
      <View style={estilos.grupo}>
        <Texto variante="etiqueta-campo">Zona</Texto>
        <Selector etiqueta="Zona" ancho opciones={zonas.map((z) => ({ valor: z.id, texto: `${z.name}, ${z.city}` }))} valor={zona}
          error={!!errores.zona} onCambiar={(z) => { setZona(z); setErrores({ ...errores, zona: '' }); }} />
        <Texto variante="pista" color={errores.zona ? 'alertaInk' : 'ink2'}>{errores.zona ? '⚠ ' + errores.zona : 'Es lo que ven todos.'}</Texto>
      </View>
      <Campo etiqueta="Dirección de recogida" value={datos.direccion} onChangeText={cambiar('direccion')} error={errores.direccion}
        maxLength={50} placeholder="Ej. Calle 57 # 9-20" pista="Solo la ve quien alquila, después de pagar." />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  area: { minHeight: 100, textAlignVertical: 'top' },
  grupo: { gap: espacio[1] + 2 },
});
