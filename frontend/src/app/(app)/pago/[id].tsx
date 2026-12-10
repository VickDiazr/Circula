// HU 11: Pagar un alquiler aceptado. El pago es simulado (ver useMetodoPago).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { avisarCambio } from '@/api/cambios';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Pago as DatosPago, Reservation } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Miniatura from '@/componentes/base/Miniatura';
import Resultado from '@/componentes/base/Resultado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useMetodoPago } from '@/componentes/pagos/useMetodoPago';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

function Linea({ nombre, detalle, valor }: { nombre: string; detalle?: string; valor: string }) {
  return (
    <View style={estilos.linea}>
      <View style={estilos.flex}>
        <Texto color="ink2">{nombre}</Texto>
        {detalle && <Texto variante="pista" color="ink3">{detalle}</Texto>}
      </View>
      <Texto variante="titulo-3">{valor}</Texto>
    </View>
  );
}

function verSolicitudes() {
  router.dismissAll();
  router.navigate('/solicitudes');
}

export default function Pago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colores } = useTema();
  const pedir = useCallback(() => solicitudes.ver(Number(id)), [id]);
  const { datos: s, cargando, error, recargar } = useCarga(pedir);
  const metodoPago = useMetodoPago();
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const [rechazado, setRechazado] = useState('');
  const [pagada, setPagada] = useState<{ payment: DatosPago; reservation: Reservation } | null>(null);

  async function pagar() {
    if (!s) return;
    setErrorPago('');
    const resultado = metodoPago.resultado();
    if (!resultado) return;
    setPagando(true);
    try {
      setPagada(await solicitudes.pagar(s.id, resultado));
      avisarCambio();
    } catch (err) {
      if (esErrorApi(err) && err.codigo === 'PAYMENT_FAILED') setRechazado(err.message);
      else setErrorPago(mensajeDeError(err));
    }
    setPagando(false);
  }

  if (cargando) return <Contenedor titulo="Pago"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !s) {
    return (
      <Contenedor titulo="Pago">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta solicitud.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  // La pasarela no respondió a tiempo: la reserva queda en PAYMENT_PENDING y no se cobra dos veces al reintentar
  if (pagada && pagada.payment.status === 'PENDING') {
    return (
      <Resultado titulo="Pago en proceso"
        mensaje="El banco no respondió a tiempo. Las fechas siguen apartadas y no se cobra dos veces: revisa el seguimiento en unos minutos o intenta de nuevo."
        acciones={
          <>
            <Boton texto="Intentar de nuevo" onPress={() => { setPagada(null); recargar(); }} />
            <Boton texto="Ver seguimiento" variante="texto" onPress={verSolicitudes} />
          </>
        } />
    );
  }

  if (pagada) {
    const r = pagada.reservation;
    return (
      <Resultado titulo="Pago aprobado"
        mensaje={`Pagaste ${formatearPrecio(pagada.payment.amount)} por ${r.listing.title}. Las fechas quedaron reservadas.`}
        acciones={<Boton texto="Ver seguimiento" onPress={verSolicitudes} />}>
        <Tarjeta>
          <Linea nombre="Referencia" valor={'#' + pagada.payment.id} />
          <Linea nombre="Fechas" valor={`${formatearFecha(r.startDate)} al ${formatearFecha(r.endDate)}`} />
          {!!r.pickupAddress && <Linea nombre="Dirección para recoger" valor={r.pickupAddress} />}
        </Tarjeta>
      </Resultado>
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

  const m = s.amounts;
  const yaNoSePaga = s.status !== 'ACCEPTED' && s.status !== 'PAYMENT_PENDING';
  const pie = yaNoSePaga ? null : (
    <>
      {errorPago ? <Aviso tipo="error" texto={errorPago} /> : null}
      <Boton texto={`Pagar ${formatearPrecio(m.totalAmount)}`} onPress={pagar} cargando={pagando} />
    </>
  );

  return (
    <Contenedor titulo="Pago" pie={pie}>
      <Tarjeta>
        <View style={estilos.objeto}>
          <Miniatura foto={s.listing.coverImageUrl ?? undefined} tam={64} />
          <View style={estilos.flex}>
            <Texto variante="titulo-tarjeta">{s.listing.title}</Texto>
            <Texto variante="pista" color="ink2">{formatearFecha(s.startDate)} al {formatearFecha(s.endDate)}</Texto>
          </View>
        </View>
        <View style={[estilos.separador, { backgroundColor: colores.line }]} />
        <Linea nombre="Alquiler" detalle={`${m.days === 1 ? '1 día' : `${m.days} días`} × ${formatearPrecio(m.pricePerDay)}`}
          valor={formatearPrecio(m.rentalAmount)} />
        <Linea nombre="Póliza obligatoria" detalle="Sin depósito" valor={formatearPrecio(m.policyCost)} />
        {m.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(m.shippingCost)} />}
        {m.serviceFee > 0 && <Linea nombre="Tarifa de servicio" valor={formatearPrecio(m.serviceFee)} />}
        <View style={[estilos.punteado, { borderColor: colores.edge }]} />
        <View style={estilos.linea}>
          <Texto variante="titulo-2">Total a pagar</Texto>
          <Texto variante="precio">{formatearPrecio(m.totalAmount)}</Texto>
        </View>
      </Tarjeta>

      {yaNoSePaga ? <Aviso tipo="info" texto="Esta solicitud ya no está pendiente de pago." /> : metodoPago.vista}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  objeto: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  separador: { height: 1 },
  punteado: { borderTopWidth: 1.5, borderStyle: 'dashed' },
  linea: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio[3] },
});
