// HU 8: Buscar productos (por texto, categoría y zona). Las empresas no alquilan: van a su Panel.
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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
import { useCatalogos } from '@/utilidades/useCatalogos';

export default function Explorar() {
  const { perfil } = useSesion();
  const { esTablet } = useTamano();
  const [texto, setTexto] = useState('');
  const { categorias, zonas } = useCatalogos();
  // Filtros que ya se aplicaron (el texto cuenta al buscar)
  const [filtros, setFiltros] = useState<FiltrosBusqueda>({});
  const pedir = useCallback(() => publicaciones.buscar(filtros), [filtros]);
  const { datos, cargando, error, recargar } = useCarga(pedir);

  const buscar = useCallback((q: string) => setFiltros((f) => (f.q === (q.trim() || undefined) ? f : { ...f, q: q.trim() || undefined })), []);

  useEffect(() => {
    const t = setTimeout(() => buscar(texto), 350);
    return () => clearTimeout(t);
  }, [texto, buscar]);

  if (perfil?.role === 'BUSINESS') return <Redirect href="/panel" />;

  const hayFiltros = !!(filtros.q || filtros.zoneId || filtros.categoryId);
  const opcionesCategoria = [{ valor: 0, texto: 'Todas las categorías' }, ...categorias.map((c) => ({ valor: c.id, texto: c.name }))];
  const opcionesZona = [{ valor: 0, texto: 'Todas las zonas' }, ...zonas.map((z) => ({ valor: z.id, texto: z.name }))];

  function limpiar() {
    setTexto('');
    setFiltros({});
  }

  const total = datos?.total ?? 0;
  const encabezado = (
    <View style={estilos.encabezado}>
      <Buscador etiqueta="Buscar objetos" placeholder="Busca taladro, carpa, luces…" value={texto} onChangeText={setTexto}
        onSubmitEditing={() => buscar(texto)} onBorrar={() => { setTexto(''); buscar(''); }} />
      <View style={[estilos.filtros, esTablet && estilos.filtrosTablet]}>
        <Texto variante="titulo-2" accessibilityLiveRegion="polite" style={esTablet && estilos.flex}>
          {cargando && !datos ? 'Buscando…' : total === 1 ? '1 resultado' : `${total} resultados`}
        </Texto>
        <View style={estilos.selectores}>
          <Selector etiqueta="Categoría" opciones={opcionesCategoria} valor={filtros.categoryId ?? 0}
            onCambiar={(id) => setFiltros({ ...filtros, categoryId: id || undefined })} />
          <Selector etiqueta="Zona" opciones={opcionesZona} valor={filtros.zoneId ?? 0}
            onCambiar={(id) => setFiltros({ ...filtros, zoneId: id || undefined })} />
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
});
