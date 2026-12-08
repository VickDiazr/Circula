// HU 33 y 55: Planes de la empresa. Muestra el plan actual y deja cambiarlo o renovarlo (pago simulado).
// Si el pago falla se puede reintentar; si el banco no responde, el plan no cambia hasta que llegue la respuesta.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import { Plan, ResultadoSimulado } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Segmentos from '@/componentes/base/Segmentos';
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
  p.maxActiveListings === null
    ? 'Publicaciones activas sin límite'
    : p.maxActiveListings === 1
      ? '1 publicación activa'
      : `Hasta ${p.maxActiveListings} publicaciones activas`;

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
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito' | 'info'; texto: string } | null>(null);
  const [simulado, setSimulado] = useState<ResultadoSimulado>('APPROVE');

  async function cambiar() {
    if (!elegido) return;
    setCambiando(true);
    try {
      const r = await planes.cambiar(elegido.id, simulado);
      if (r.payment?.status === 'PENDING') {
        setAviso({ tipo: 'info', texto: 'El banco no respondió a tiempo. Tu plan cambia cuando llegue la respuesta; no se cobra dos veces.' });
      } else {
        setAviso({ tipo: 'exito', texto: `Ahora tienes el plan ${r.subscription.plan.name}.` });
      }
      recargar();
    } catch (e) {
      // Si el pago se rechaza, el plan no cambia y se puede volver a intentar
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
        Usas {actual.activeListings}
        {actual.plan.maxActiveListings === null ? '' : ` de ${actual.plan.maxActiveListings}`} publicaciones activas
        {actual.expiresAt ? ` y tu plan vence el ${formatearFecha(actual.expiresAt)}.` : '.'} Los precios son de ejemplo y el pago es simulado.
      </Texto>
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}
      <View style={estilos.prueba}>
        <Texto variante="etiqueta-campo">Resultado del pago de prueba</Texto>
        <Segmentos opciones={[{ valor: 'APPROVE', texto: 'Aprobado' }, { valor: 'FAIL', texto: 'Rechazado' }, { valor: 'TIMEOUT', texto: 'Sin respuesta' }]}
          valor={simulado} onCambiar={setSimulado} />
      </View>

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
                {formatearPrecio(p.priceMonthly)}
                {p.priceMonthly > 0 && <Texto color="ink2"> / mes</Texto>}
              </Texto>
              {beneficios(lista, i).map((b) => (
                <View key={b} style={estilos.beneficio}>
                  <Icono nombre="checkmark" color="brandInk" tam={18} />
                  <Texto style={estilos.flex}>{b}</Texto>
                </View>
              ))}
              {!esActual && <Boton texto="Elegir este plan" onPress={() => setElegido(p)} />}
              {esActual && p.priceMonthly > 0 && <Boton texto="Renovar por 30 días" variante="secundario" onPress={() => setElegido(p)} />}
            </Tarjeta>
          );
        })}
      </View>

      <Dialogo
        visible={!!elegido}
        titulo={elegido?.id === actual.plan.id ? `¿Renovar el plan ${elegido?.name}?` : `¿Cambiar al plan ${elegido?.name}?`}
        mensaje={
          elegido
            ? `${limiteTexto(elegido)}. ` +
              (elegido.priceMonthly > 0 ? `Se cobra ${formatearPrecio(elegido.priceMonthly)} por 30 días (pago simulado).` : 'No tiene costo.')
            : ''
        }
        textoConfirmar={elegido?.id === actual.plan.id ? 'Renovar' : 'Cambiar plan'}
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
  prueba: { gap: espacio[2] },
});
