// HU 33: Plan de la empresa. Muestra el plan actual y deja cambiarlo (pago simulado).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import { Plan } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useTamano } from '@/componentes/estructura/useTamano';
import { espacio } from '@/tema/tema';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

async function cargarTodo() {
  const [lista, actual] = await Promise.all([planes.ver(), planes.miSuscripcion()]);
  return { lista, actual };
}

const limiteTexto = (p: Plan) =>
  p.listingLimit === null
    ? 'Publicaciones activas sin límite'
    : p.listingLimit === 1
      ? '1 publicación activa'
      : `Hasta ${p.listingLimit} publicaciones activas`;

export default function MiPlan() {
  const { esTablet } = useTamano();
  const { datos, cargando, error, recargar } = useCarga(cargarTodo);
  const [elegido, setElegido] = useState<Plan | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  async function cambiar() {
    if (!elegido) return;
    setCambiando(true);
    try {
      const r = await planes.cambiar(elegido.id);
      setAviso({ tipo: 'exito', texto: `Ahora tienes el plan ${r.plan.name}.` });
      recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDeError(e) });
    }
    setCambiando(false);
    setElegido(null);
  }

  if (cargando && !datos) return <Contenedor titulo="Mi plan"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error && !datos) {
    return <Contenedor titulo="Mi plan"><EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} /></Contenedor>;
  }
  if (!datos) return null;
  const { lista, actual } = datos;

  return (
    <Contenedor titulo="Mi plan" ancho={esTablet ? 'amplio' : 'formulario'}>
      <Texto color="ink2">
        Usas {actual.listingsUsed}
        {actual.plan.listingLimit === null ? '' : ` de ${actual.plan.listingLimit}`} publicaciones activas
        {actual.endDate ? `. Se renueva el ${formatearFecha(actual.endDate)}.` : '.'}
      </Texto>
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}

      <View style={[estilos.planes, esTablet && estilos.planesTablet]}>
        {lista.map((p) => {
          const esActual = p.id === actual.plan.id;
          return (
            <Tarjeta key={p.id} seleccionada={esActual} style={esTablet ? estilos.flex : undefined}>
              {esActual && <EtiquetaEstado texto="Tu plan" tipo="bien" />}
              <Texto variante="titulo-2">{p.name}</Texto>
              <Texto variante="precio" color="brandInk">
                {p.price === 0 ? 'Gratis' : formatearPrecio(p.price)}
                {p.price > 0 && <Texto variante="cuerpo" color="ink2"> / mes</Texto>}
              </Texto>
              <Texto color="ink2">{limiteTexto(p)}</Texto>
              {!esActual && (
                <Boton texto={`Cambiar a ${p.name}`} variante="secundario" onPress={() => setElegido(p)} />
              )}
            </Tarjeta>
          );
        })}
      </View>

      <Dialogo
        visible={!!elegido}
        titulo={`¿Cambiar al plan ${elegido?.name}?`}
        mensaje={
          elegido
            ? `${limiteTexto(elegido)}. ` +
              (elegido.price > 0 ? `Se cobra ${formatearPrecio(elegido.price)} al mes (pago simulado).` : 'No tiene costo.')
            : ''
        }
        textoConfirmar="Cambiar plan"
        cargando={cambiando}
        onConfirmar={cambiar}
        onCancelar={() => setElegido(null)}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  planes: { gap: espacio[3] },
  planesTablet: { flexDirection: 'row', alignItems: 'stretch' },
  flex: { flex: 1 },
});
