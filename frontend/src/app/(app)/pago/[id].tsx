// HU 11: Pagar un alquiler aceptado. El pago es simulado: se elige si sale aprobado o rechazado.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Reservation } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Chip from '@/componentes/base/Chip';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { diasEntre } from '@/utilidades/fechas';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

function Linea({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'}>{valor}</Texto>
    </View>
  );
}

export default function Pago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // No hay ruta para ver una sola solicitud: se busca entre las enviadas
  const pedir = useCallback(async () => {
    const enviadas = await solicitudes.mias('sent');
    return enviadas.find((s) => s.id === Number(id)) ?? null;
  }, [id]);
  const { datos: s, cargando, error, recargar } = useCarga(pedir);
  const [resultado, setResultado] = useState<'SUCCESS' | 'FAIL'>('SUCCESS');
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const [pagada, setPagada] = useState<Reservation | null>(null);

  async function pagar() {
    if (!s) return;
    setPagando(true);
    setErrorPago('');
    try {
      setPagada(await solicitudes.pagar(s.id, resultado));
    } catch (e) {
      setErrorPago(mensajeDeError(e));
    }
    setPagando(false);
  }

  if (cargando) return <Contenedor titulo="Pagar"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !s) {
    return (
      <Contenedor titulo="Pagar">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta solicitud.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  if (pagada) {
    return (
      <Contenedor titulo="Pago aprobado" volver={false}>
        <Aviso tipo="exito" texto={`Pagaste ${formatearPrecio(pagada.total)} por ${pagada.listing.name}.`} />
        <Tarjeta>
          <Linea nombre="Referencia" valor={pagada.paymentRef ?? '-'} />
          <Linea nombre="Fechas" valor={`${formatearFecha(pagada.startDate)} al ${formatearFecha(pagada.endDate)}`} />
        </Tarjeta>
        <Texto color="ink2">La entrega se marca sola el día de inicio y la devolución el último día.</Texto>
        <Boton texto="Volver a mis solicitudes" onPress={() => router.dismissTo('/solicitudes')} />
      </Contenedor>
    );
  }

  const dias = diasEntre(s.startDate, s.endDate);
  const yaNoSePaga = s.status !== 'ACCEPTED';

  return (
    <Contenedor titulo="Pagar">
      <Texto variante="titulo-2" accessibilityRole="header">{s.listing.name}</Texto>
      <Texto color="ink2">
        {formatearFecha(s.startDate)} al {formatearFecha(s.endDate)} · {dias === 1 ? '1 día' : `${dias} días`}
      </Texto>

      <Tarjeta>
        <Linea nombre="Alquiler" valor={formatearPrecio(s.price)} />
        <Linea nombre="Póliza" valor={formatearPrecio(s.policyCost)} />
        {s.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(s.shippingCost)} />}
        <Linea nombre="Total a pagar" valor={formatearPrecio(s.total)} fuerte />
      </Tarjeta>

      {yaNoSePaga ? (
        <Aviso tipo="info" texto="Esta solicitud ya no está pendiente de pago." />
      ) : (
        <>
          <Tarjeta>
            <Texto variante="titulo-3">Pago simulado</Texto>
            <Texto variante="pista" color="ink2">
              Circula aún no cobra de verdad. Elige cómo quieres que salga el pago para probar.
            </Texto>
            <View style={estilos.chips}>
              <Chip texto="Aprobado" seleccionado={resultado === 'SUCCESS'} onPress={() => setResultado('SUCCESS')} />
              <Chip texto="Rechazado" seleccionado={resultado === 'FAIL'} onPress={() => setResultado('FAIL')} />
            </View>
          </Tarjeta>
          {errorPago ? <Aviso tipo="error" texto={errorPago} /> : null}
          <Boton texto={`Pagar ${formatearPrecio(s.total)}`} onPress={pagar} cargando={pagando} />
        </>
      )}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3] },
  chips: { flexDirection: 'row', gap: espacio[2] },
});
