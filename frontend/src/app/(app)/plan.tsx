// HU 33: Planes de la empresa. Muestra el plan actual y deja cambiarlo (pago simulado).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import { Plan } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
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

// Beneficios: solo lo que el MVP tiene (límite de publicaciones)
function beneficios(lista: Plan[], i: number) {
  const base = i === 0 ? 'Gestión de solicitudes y pagos' : `Todo lo del plan ${lista[i - 1].name}`;
  return [base, limiteTexto(lista[i])];
}

export default function Planes() {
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

  if (cargando && !datos) return <Contenedor titulo="Planes"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error && !datos) {
    return <Contenedor titulo="Planes"><EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} /></Contenedor>;
  }
  if (!datos) return null;
  const { lista, actual } = datos;

  return (
    <Contenedor titulo="Planes" ancho={esTablet ? 'amplio' : 'formulario'}>
      <Texto color="ink2">
        Usas {actual.listingsUsed}
        {actual.plan.listingLimit === null ? '' : ` de ${actual.plan.listingLimit}`} publicaciones activas
        {actual.endDate ? ` y tu plan se renueva el ${formatearFecha(actual.endDate)}.` : '.'} Los precios son de ejemplo y el pago es simulado.
      </Texto>
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}

      <View style={[estilos.planes, esTablet && estilos.planesTablet]}>
        {lista.map((p, i) => {
          const esActual = p.id === actual.plan.id;
          return (
            <Tarjeta key={p.id} seleccionada={esActual} style={esTablet ? estilos.flex : undefined}>
              <View style={estilos.fila}>
                <Texto variante="titulo-2" style={estilos.flex}>{p.name}</Texto>
                {esActual && <Insignia texto="Plan actual" tipo="fuerte" />}
              </View>
              <Texto variante="precio">
                {formatearPrecio(p.price)}
                {p.price > 0 && <Texto color="ink2"> / mes</Texto>}
              </Texto>
              {beneficios(lista, i).map((b) => (
                <View key={b} style={estilos.beneficio}>
                  <Icono nombre="checkmark" color="brandInk" tam={18} />
                  <Texto style={estilos.flex}>{b}</Texto>
                </View>
              ))}
              {!esActual && <Boton texto="Elegir este plan" onPress={() => setElegido(p)} />}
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
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  beneficio: { flexDirection: 'row', gap: espacio[2], alignItems: 'flex-start' },
});
