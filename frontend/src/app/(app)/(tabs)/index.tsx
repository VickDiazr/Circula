// HU 8: Buscar productos (por texto, categoría y ubicación)
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import * as publicaciones from '@/api/publicaciones';
import { FiltrosBusqueda } from '@/api/tipos';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Chip from '@/componentes/base/Chip';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import Cuadricula from '@/componentes/estructura/Cuadricula';
import { useTamano } from '@/componentes/estructura/useTamano';
import TarjetaPublicacion from '@/componentes/publicaciones/TarjetaPublicacion';
import { espacio } from '@/tema/tema';
import { useCarga } from '@/utilidades/useCarga';

export default function Explorar() {
  const { esTablet } = useTamano();
  const [texto, setTexto] = useState('');
  const [lugar, setLugar] = useState('');
  // Filtros que ya se aplicaron (los campos solo cuentan al tocar Buscar)
  const [filtros, setFiltros] = useState<FiltrosBusqueda>({});
  const pedir = useCallback(() => publicaciones.buscar(filtros), [filtros]);
  const { datos, cargando, error, recargar } = useCarga(pedir);

  const buscar = () => setFiltros({ ...filtros, q: texto.trim() || undefined, location: lugar.trim() || undefined });
  const elegirCategoria = (id?: number) => setFiltros({ ...filtros, categoryId: id });
  const hayFiltros = !!(filtros.q || filtros.location || filtros.categoryId);

  function limpiar() {
    setTexto('');
    setLugar('');
    setFiltros({});
  }

  const encabezado = (
    <View style={estilos.encabezado}>
      <Texto variante="titulo-1" accessibilityRole="header">Explorar</Texto>
      <View style={[estilos.campos, esTablet && estilos.camposTablet]}>
        <View style={estilos.flex}>
          <Campo etiqueta="¿Qué necesitas?" value={texto} onChangeText={setTexto} placeholder="Ej.: taladro, carpa"
            returnKeyType="search" onSubmitEditing={buscar} />
        </View>
        <View style={estilos.flex}>
          <Campo etiqueta="¿Dónde?" value={lugar} onChangeText={setLugar} placeholder="Barrio o ciudad"
            returnKeyType="search" onSubmitEditing={buscar} />
        </View>
      </View>
      <Boton texto="Buscar" onPress={buscar} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chips}>
        <Chip texto="Todas" seleccionado={!filtros.categoryId} onPress={() => elegirCategoria(undefined)} />
        {publicaciones.categorias.map((c) => (
          <Chip key={c.id} texto={c.name} seleccionado={filtros.categoryId === c.id} onPress={() => elegirCategoria(c.id)} />
        ))}
      </ScrollView>
      {datos && (
        <Texto color="ink2" accessibilityLiveRegion="polite">
          {datos.total === 1 ? '1 resultado' : `${datos.total} resultados`}
        </Texto>
      )}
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
    <Contenedor enPestana ancho="amplio" desplazable={false} style={{ padding: 0 }}>
      <Cuadricula
        // Mientras carga una búsqueda nueva no se muestran los resultados viejos
        datos={cargando || error ? [] : datos?.items ?? []}
        clave={(p) => String(p.id)}
        encabezado={encabezado}
        vacio={vacio}
        recargando={cargando && !!datos}
        onRecargar={recargar}
        render={(p) => <TarjetaPublicacion publicacion={p} onPress={() => router.push(`/publicacion/${p.id}`)} />}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  encabezado: { gap: espacio[3], marginBottom: espacio[3] },
  campos: { gap: espacio[3] },
  camposTablet: { flexDirection: 'row' },
  flex: { flex: 1 },
  chips: { gap: espacio[2] },
});
