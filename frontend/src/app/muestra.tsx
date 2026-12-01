// Pantalla temporal para revisar componentes, temas y datos de ejemplo en celular y tablet.
// Se quita cuando existan las pantallas de los flujos.
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { configMock } from '@/api/mock/servidor';
import * as publicaciones from '@/api/publicaciones';
import { Foto, Listing } from '@/api/tipos';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Chip from '@/componentes/base/Chip';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import Cuadricula from '@/componentes/estructura/Cuadricula';
import { useTamano } from '@/componentes/estructura/useTamano';
import SelectorFotos from '@/fotos/SelectorFotos';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';
import { correo } from '@/utilidades/validaciones';

// Fuera del componente para que no cambie en cada render
const buscarTodas = () => publicaciones.buscar({}).then((r) => r.items);

function TarjetaPublicacion({ p }: { p: Listing }) {
  return (
    <Tarjeta onPress={() => {}} accessibilityLabel={`${p.name}, ${formatearPrecio(p.price)} por día`}>
      <Image source={{ uri: p.images[0] }} style={estilos.foto} accessibilityIgnoresInvertColors />
      <Texto variante="titulo-tarjeta">{p.name}</Texto>
      <Texto variante="titulo-tarjeta" color="brandInk">{formatearPrecio(p.price)} / día</Texto>
      <Texto variante="pista" color="ink2">{p.generalLocation}</Texto>
    </Tarjeta>
  );
}

export default function Muestra() {
  const { nombre, cambiarTema } = useTema();
  const { clase, ancho, columnas } = useTamano();
  const [email, setEmail] = useState('');
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [chip, setChip] = useState(1);
  const { datos, cargando, error, recargar } = useCarga(buscarTodas);

  // El siguiente pedido al backend de ejemplo falla a propósito
  function probarError() {
    configMock.forzarError = true;
    recargar();
    setTimeout(() => (configMock.forzarError = false), configMock.demora + 100);
  }

  const encabezado = (
    <View style={estilos.seccion}>
      <Texto variante="titulo-1">Muestra de componentes</Texto>
      <Texto color="ink2">Ancho {Math.round(ancho)} px · {clase} · {columnas} columna(s)</Texto>
      <View style={estilos.fila}>
        <Boton
          texto={nombre === 'claro' ? 'Usar alto contraste' : 'Usar tema claro'}
          variante="secundario"
          pequeno
          onPress={() => cambiarTema(nombre === 'claro' ? 'contraste-claro' : 'claro')}
        />
        <Boton texto="Probar error" variante="destructivo" pequeno onPress={probarError} />
      </View>

      <Texto variante="titulo-2">Botones</Texto>
      <Boton texto="Solicitar alquiler" onPress={() => {}} />
      <View style={estilos.fila}>
        <Boton texto="Ver planes" variante="secundario" pequeno onPress={() => {}} />
        <Boton texto="Eliminar" variante="destructivo" pequeno onPress={() => {}} />
        <Boton texto="Cancelar" variante="texto" pequeno onPress={() => {}} />
        <Boton texto="Cargando" pequeno cargando onPress={() => {}} />
      </View>

      <Texto variante="titulo-2">Campos</Texto>
      <Campo etiqueta="Correo" value={email} onChangeText={setEmail} keyboardType="email-address"
        autoCapitalize="none" pista="Te enviaremos un código" error={email ? correo(email) : ''} />

      <Texto variante="titulo-2">Chips y estados</Texto>
      <View style={estilos.fila}>
        {publicaciones.categorias.map((c) => (
          <Chip key={c.id} texto={c.name} seleccionado={chip === c.id} onPress={() => setChip(c.id)} />
        ))}
      </View>
      <View style={estilos.fila}>
        <EtiquetaEstado tipo="bien" texto="Activa" />
        <EtiquetaEstado tipo="pendiente" texto="Pago pendiente" />
        <EtiquetaEstado tipo="actuar" texto="Por responder" />
        <EtiquetaEstado tipo="espera" texto="Solicitud enviada" />
        <EtiquetaEstado tipo="cerrado" texto="Pausada" />
        <EtiquetaEstado tipo="fallo" texto="Rechazada" />
      </View>

      <Texto variante="titulo-2">Fotos</Texto>
      <SelectorFotos fotos={fotos} onCambiar={setFotos} />

      <Texto variante="titulo-2">Publicaciones (datos de ejemplo)</Texto>
    </View>
  );

  if (cargando) return <EstadoPantalla tipo="cargando" mensaje="Cargando publicaciones…" />;
  if (error) return <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;

  return (
    <Contenedor ancho="amplio" desplazable={false} style={{ padding: 0 }}>
      <Cuadricula
        datos={datos ?? []}
        clave={(p) => String(p.id)}
        render={(p) => <TarjetaPublicacion p={p} />}
        encabezado={encabezado}
        vacio={<EstadoPantalla tipo="vacio" titulo="No hay publicaciones" />}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: espacio[3], marginBottom: espacio[3] },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radio.md },
});
