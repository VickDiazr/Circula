// HU 33 y 55: Pagar un plan (cambiarlo o renovarlo por 30 días). El pago es simulado, igual que el de un alquiler.
// Si el pago falla se puede reintentar; si el banco no responde, el plan no cambia hasta que llegue la respuesta.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import { Pago as DatosPago, Suscripcion } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Resultado from '@/componentes/base/Resultado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useMetodoPago } from '@/componentes/pagos/useMetodoPago';
import { espacio } from '@/tema/tema';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

export default function PagoPlan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedir = useCallback(async () => {
    const [lista, actual] = await Promise.all([planes.ver(), planes.miSuscripcion()]);
    return { plan: lista.find((p) => p.id === Number(id)), actual };
  }, [id]);
  const { datos, cargando, error, recargar } = useCarga(pedir);
  const metodoPago = useMetodoPago();
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const [rechazado, setRechazado] = useState('');
  const [pagado, setPagado] = useState<{ payment: DatosPago | null; subscription: Suscripcion } | null>(null);

  async function pagar() {
    if (!datos?.plan) return;
    setErrorPago('');
    const resultado = metodoPago.resultado();
    if (!resultado) return;
    setPagando(true);
    try {
      setPagado(await planes.cambiar(datos.plan.id, resultado));
    } catch (err) {
      if (esErrorApi(err) && err.codigo === 'PAYMENT_FAILED') setRechazado(err.message);
      else setErrorPago(mensajeDeError(err));
    }
    setPagando(false);
  }

  if (cargando) return <Contenedor titulo="Pagar plan"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !datos?.plan) {
    return (
      <Contenedor titulo="Pagar plan">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos este plan.'} onReintentar={recargar} />
      </Contenedor>
    );
  }
  const { plan, actual } = datos;
  const volver = <Boton texto="Volver a Planes" onPress={() => router.back()} />;

  // La pasarela no respondió a tiempo: el plan no cambia todavía y no se cobra dos veces
  if (pagado?.payment?.status === 'PENDING') {
    return (
      <Resultado titulo="Pago en proceso"
        mensaje="El banco no respondió a tiempo. Tu plan cambia cuando llegue la respuesta; no se cobra dos veces."
        acciones={volver} />
    );
  }

  if (pagado) {
    const s = pagado.subscription;
    return (
      <Resultado titulo="Pago aprobado"
        mensaje={`Ahora tienes el plan ${s.plan.name}${s.expiresAt ? ` hasta el ${formatearFecha(s.expiresAt)}` : ''}.`}
        acciones={volver} />
    );
  }

  if (rechazado) {
    return (
      <Resultado exito={false} titulo="Pago rechazado" mensaje={rechazado}
        acciones={
          <>
            <Boton texto="Intentar de nuevo" onPress={() => setRechazado('')} />
            <Boton texto="Volver" variante="texto" onPress={() => router.back()} />
          </>
        } />
    );
  }

  const renovar = plan.id === actual.plan.id;
  const pie = (
    <>
      {errorPago ? <Aviso tipo="error" texto={errorPago} /> : null}
      <Boton texto={`Pagar ${formatearPrecio(plan.priceMonthly)}`} onPress={pagar} cargando={pagando} />
    </>
  );

  return (
    <Contenedor titulo={renovar ? 'Renovar plan' : 'Cambiar de plan'} pie={pie}>
      <Tarjeta>
        <Texto variante="titulo-tarjeta">Plan {plan.name}</Texto>
        <Texto color="ink2">
          {plan.maxActiveListings === null ? 'Publicaciones activas sin límite' : `Hasta ${plan.maxActiveListings} publicaciones activas`}
        </Texto>
        <View style={estilos.linea}>
          <Texto variante="titulo-2">Total por 30 días</Texto>
          <Texto variante="precio">{formatearPrecio(plan.priceMonthly)}</Texto>
        </View>
      </Tarjeta>
      {metodoPago.vista}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  linea: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio[3] },
});
