// HU 8: Buscar productos (por texto, categoría y zona). Las empresas no alquilan: van a su Panel.
import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as publicaciones from '@/api/publicaciones';
import { FiltrosBusqueda } from '@/api/tipos';
import Buscador from '@/componentes/base/Buscador';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Selector from '@/componentes/base/Selector';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import Cuadricula from '@/componentes/estructura/Cuadricula';
import { useTamano } from '@/componentes/estructura/useTamano';
import TarjetaPublicacion from '@/componentes/publicaciones/TarjetaPublicacion';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useCarga } from '@/utilidades/useCarga';

const opcionesCategoria = [
  { valor: 0, texto: 'Todas las categorías' },
  ...publicaciones.categorias.map((c) => ({ valor: c.id, texto: c.name })),
];

export default function Explorar() {
  const { perfil } = useSesion();
  const { esTablet } = useTamano();
  const [texto, setTexto] = useState('');
  const [lugar, setLugar] = useState('');
  // Filtros que ya se aplicaron (el texto y la zona cuentan al buscar)
  const [filtros, setFiltros] = useState<FiltrosBusqueda>({});
  const pedir = useCallback(() => publicaciones.buscar(filtros), [filtros]);
  const { datos, cargando, error, recargar } = useCarga(pedir);

  if (perfil?.role === 'BUSINESS') return <Redirect href="/panel" />;

  const buscar = (q = texto, zona = lugar) =>
    setFiltros({ ...filtros, q: q.trim() || undefined, location: zona.trim() || undefined });
  const hayFiltros = !!(filtros.q || filtros.location || filtros.categoryId);

  function limpiar() {
    setTexto('');
    setLugar('');
    setFiltros({});
  }

  const total = datos?.total ?? 0;
  const encabezado = (
    <View style={estilos.encabezado}>
      <Buscador etiqueta="Buscar objetos" placeholder="Busca taladro, carpa, luces…" value={texto} onChangeText={setTexto}
        onSubmitEditing={() => buscar()} onBorrar={() => { setTexto(''); buscar('', lugar); }} />
      <View style={[estilos.filtros, esTablet && estilos.filtrosTablet]}>
        <Texto variante="titulo-2" accessibilityLiveRegion="polite" style={esTablet && estilos.flex}>
          {cargando && !datos ? 'Buscando…' : total === 1 ? '1 resultado' : `${total} resultados`}
        </Texto>
        <View style={estilos.selectores}>
          <Selector etiqueta="Categoría" opciones={opcionesCategoria} valor={filtros.categoryId ?? 0}
            onCambiar={(id) => setFiltros({ ...filtros, categoryId: id || undefined })} />
          <Buscador etiqueta="Zona o barrio" icono="location-outline" pequeno placeholder="¿Dónde?" value={lugar}
            onChangeText={setLugar} onSubmitEditing={() => buscar()} onBorrar={() => { setLugar(''); buscar(texto, ''); }}
            style={estilos.zona} />
        </View>
      </View>
    </View>
  );

  let vacio = <EstadoPantalla tipo="cargando" />;
  if (error) vacio = <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;
  else if (!cargando) {
    vacio = (
      <EstadoPantalla tipo="vacio" titulo="No encontramos nada"
        mensaje={hayFiltros ? 'Prueba con otras palabras, otra zona u otra categoría.' : 'Aún no hay publicaciones activas.'}
        accion={hayFiltros ? { texto: 'Quitar filtros', onPress: limpiar } : undefined} />
    );
  }

  return (
    <Contenedor enPestana titulo="Explorar" volver={false} ancho="amplio" desplazable={false} style={{ padding: 0 }}
      accion={{ texto: 'Publicar', onPress: () => router.push('/publicacion/nueva') }}>
      <Cuadricula
        // Mientras carga una búsqueda nueva no se muestran los resultados viejos
        datos={cargando || error ? [] : datos?.items ?? []}
        clave={(p) => String(p.id)}
        encabezado={encabezado}
        vacio={vacio}
        recargando={cargando && !!datos}
        onRecargar={recargar}
        render={(p) => <TarjetaPublicacion publicacion={p} fila={!esTablet} onPress={() => router.push(`/publicacion/${p.id}`)} />}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  encabezado: { gap: espacio[4], marginBottom: espacio[1] },
  filtros: { gap: espacio[3] },
  filtrosTablet: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  selectores: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2], alignItems: 'center' },
  zona: { flex: 1, minWidth: 130, maxWidth: 260 },
});
