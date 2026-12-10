// Seguimiento de una solicitud: anillo de avance, objeto, fechas, avance paso a paso y costos.
// Abajo, fijas, las acciones según el estado y quién mira:
// quien alquila: pagar (HU 11), cancelar antes de pagar (HU 52), confirmar que lo recibió (HU 53);
// el dueño: aceptar o rechazar (HU 10), confirmar la devolución (HU 54), reportar (HU 34-35).
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { avisarCambio } from '@/api/cambios';
import { mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Reservation, TipoReporte } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import Miniatura from '@/componentes/base/Miniatura';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio, margenPie } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { etiquetaSolicitud, Lado, pasoActual, PASOS, siguienteAccion } from '@/utilidades/estadosSolicitud';
import { yaPaso } from '@/utilidades/fechas';
import { formatearFecha, formatearFechaHora, formatearPrecio } from '@/utilidades/formato';
import AnilloAvance from './AnilloAvance';
import HojaReporte from './HojaReporte';
import LineaTiempo, { Paso } from './LineaTiempo';

type Props = { solicitud: Reservation; lado: Lado; onCambio: () => void; enPantalla?: boolean };

// Acción que pide confirmación antes de llamar a la API
type Accion = 'rechazar' | 'cancelar' | 'entrega' | 'devolucion';

const DIALOGOS: Record<Accion, { titulo: string; mensaje: string; boton: string; destructivo?: boolean }> = {
  rechazar: { titulo: '¿Rechazar la solicitud?', mensaje: 'La persona verá que no puedes alquilarlo en esas fechas.', boton: 'Rechazar', destructivo: true },
  cancelar: { titulo: '¿Cancelar la solicitud?', mensaje: 'Las fechas quedan libres y no se hace ningún cobro.', boton: 'Cancelar solicitud', destructivo: true },
  entrega: { titulo: '¿Ya recibiste el objeto?', mensaje: 'Confírmalo solo cuando lo tengas contigo. Queda registrada la fecha y la hora.', boton: 'Sí, lo recibí' },
  devolucion: { titulo: '¿Ya te lo devolvieron?', mensaje: 'Revisa que esté en buen estado. Si tiene daños, podrás reportarlo después.', boton: 'Sí, me lo devolvieron' },
};

function Linea({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
      <Texto variante="titulo-3">{valor}</Texto>
    </View>
  );
}

// Pasos de la línea de tiempo, con la fecha real de entrega y devolución cuando ya pasó
function pasosDe(s: Reservation): Paso[] {
  if (s.status === 'REJECTED' || s.status === 'CANCELLED' || s.status === 'EXPIRED') {
    const fin = { REJECTED: 'Solicitud rechazada', CANCELLED: 'Solicitud cancelada', EXPIRED: 'Solicitud vencida' }[s.status];
    return [{ titulo: PASOS[0], estado: 'hecho' }, { titulo: fin, estado: 'fallo' }];
  }
  const hechos = pasoActual(s.status);
  const fechas: Record<number, string> = {
    3: s.deliveredAt ? formatearFecha(s.deliveredAt) : formatearFecha(s.startDate),
    4: s.returnedAt ? formatearFecha(s.returnedAt) : formatearFecha(s.endDate),
  };
  return PASOS.map((titulo, i) => {
    if (i < hechos) return { titulo, estado: 'hecho', detalle: fechas[i] };
    if (i === hechos) return { titulo, estado: 'actual', detalle: fechas[i] ? `Siguiente paso · ${fechas[i]}` : 'Siguiente paso' };
    return { titulo, estado: 'pendiente', detalle: fechas[i] };
  });
}

// Qué reporte puede hacer el dueño según el estado (el servidor también lo valida)
function reportesPosibles(s: Reservation): TipoReporte[] {
  if (s.status === 'RETURNED') return ['DAMAGE'];
  if ((s.status === 'PAID' || s.status === 'DELIVERED') && yaPaso(s.endDate)) return ['NOT_RETURNED'];
  return [];
}

export default function DetalleSolicitud({ solicitud: s, lado, onCambio, enPantalla }: Props) {
  const { colores } = useTema();
  const { bottom } = useSafeAreaInsets();
  const [confirmar, setConfirmar] = useState<Accion | null>(null);
  const [reportar, setReportar] = useState(false);
  const [trabajando, setTrabajando] = useState<Accion | 'aceptar' | null>(null);
  const [error, setError] = useState('');
  const estado = etiquetaSolicitud(s.status, lado);
  const cerrada = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(s.status);
  const tuya = lado === 'enviada';
  const reportes = tuya ? [] : reportesPosibles(s);
  const m = s.amounts;

  async function hacer(accion: Accion | 'aceptar') {
    setTrabajando(accion);
    setError('');
    try {
      if (accion === 'aceptar' || accion === 'rechazar') await solicitudes.responder(s.id, accion === 'aceptar');
      else if (accion === 'cancelar') await solicitudes.cancelar(s.id);
      else if (accion === 'entrega') await solicitudes.confirmarEntrega(s.id);
      else await solicitudes.confirmarDevolucion(s.id);
      onCambio();
      avisarCambio();
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setTrabajando(null);
    setConfirmar(null);
  }

  const titulo = s.listing.title;
  let acciones = null;
  if (!tuya && s.status === 'PENDING') {
    acciones = (
      <>
        <Boton texto="Aceptar solicitud" onPress={() => hacer('aceptar')} cargando={trabajando === 'aceptar'}
          accessibilityLabel={`Aceptar la solicitud de ${titulo}`} />
        <Boton texto="Rechazar" variante="destructivo" onPress={() => setConfirmar('rechazar')}
          accessibilityLabel={`Rechazar la solicitud de ${titulo}`} />
      </>
    );
  } else if (tuya && (s.status === 'PENDING' || s.status === 'ACCEPTED' || s.status === 'PAYMENT_PENDING')) {
    acciones = (
      <>
        {s.status === 'ACCEPTED' && (
          <Boton texto="Pagar ahora" onPress={() => router.push(`/pago/${s.id}`)} accessibilityLabel={`Pagar el alquiler de ${titulo}`} />
        )}
        {s.status === 'PAYMENT_PENDING' && (
          <Boton texto="Revisar el pago" onPress={() => router.push(`/pago/${s.id}`)} accessibilityLabel={`Revisar el pago de ${titulo}`} />
        )}
        {s.status !== 'PAYMENT_PENDING' && (
          <Boton texto="Cancelar solicitud" variante={s.status === 'ACCEPTED' ? 'texto' : 'destructivo'}
            onPress={() => setConfirmar('cancelar')} accessibilityLabel={`Cancelar la solicitud de ${titulo}`} />
        )}
      </>
    );
  } else if (tuya && s.status === 'PAID') {
    acciones = (
      <Boton texto="Ya lo recibí" onPress={() => setConfirmar('entrega')} accessibilityLabel={`Confirmar que recibiste ${titulo}`} />
    );
  } else if (!tuya && s.status === 'DELIVERED') {
    acciones = (
      <Boton texto="Ya me lo devolvieron" onPress={() => setConfirmar('devolucion')}
        accessibilityLabel={`Confirmar que te devolvieron ${titulo}`} />
    );
  }
  // El dueño puede reportar además de la otra acción (por ejemplo, no devolución con el objeto aún entregado)
  if (reportes.length) {
    acciones = (
      <>
        {acciones}
        <Boton texto={reportes[0] === 'DAMAGE' ? 'Reportar daños' : 'Reportar que no lo devolvieron'} variante="destructivo"
          onPress={() => setReportar(true)} accessibilityLabel={`Reportar un problema con ${titulo}`} />
      </>
    );
  }

  const dialogo = confirmar ? DIALOGOS[confirmar] : null;

  return (
    <View style={estilos.flex}>
      <ScrollView contentContainerStyle={[estilos.contenido, enPantalla && estilos.centrado,
        enPantalla && !(acciones || error) && { paddingBottom: bottom + espacio[4] }]}>
        <Tarjeta style={estilos.anillo}>
          {cerrada ? (
            <Texto variante="titulo-2" color="alertaInk">{estado.texto}</Texto>
          ) : (
            <AnilloAvance paso={pasoActual(s.status)} total={PASOS.length} titulo={estado.texto} />
          )}
          <Texto variante="titulo-3" color="ink2" style={estilos.textoCentro}>{siguienteAccion(s, lado)}</Texto>
          {!!s.expiresAt && (
            <Texto variante="pista" color="ink2" style={estilos.textoCentro}>Plazo: hasta el {formatearFechaHora(s.expiresAt)}</Texto>
          )}
        </Tarjeta>

        <Tarjeta>
          <View style={estilos.objeto}>
            <Miniatura foto={s.listing.coverImageUrl ?? undefined} tam={64} />
            <View style={estilos.flex}>
              <Texto variante="titulo-tarjeta">{titulo}</Texto>
              <Texto variante="pista" color="ink2">{tuya ? `Lo ofrece: ${s.owner.name}` : `Lo solicita: ${s.renter.name}`}</Texto>
            </View>
          </View>
          <View style={[estilos.separador, { backgroundColor: colores.line }]} />
          <Linea nombre="Fechas" valor={`${formatearFecha(s.startDate)} al ${formatearFecha(s.endDate)}`} />
          <Linea nombre="Días" valor={m.days === 1 ? '1 día' : `${m.days} días`} />
          <Linea nombre="Entrega" valor={s.deliveryMethod === 'SHIPPING' ? 'Envío' : 'Recoger'} />
          {!!s.pickupAddress && <Linea nombre="Dirección para recoger" valor={s.pickupAddress} />}
        </Tarjeta>

        {(s.status === 'PAID' || s.status === 'DELIVERED' || s.status === 'RETURNED') && (
          <>
            <Texto variante="titulo-2" accessibilityRole="header">Cómo funciona la devolución</Texto>
            <Tarjeta>
              <Texto>{tuya ? 'Devuelve el objeto al dueño en la fecha de fin acordada.' : 'Cuando recibas el objeto, confirma la devolución en la app.'}</Texto>
              <Texto>Si el objeto no se devuelve o llega con daños, el dueño puede reportarlo hasta 48 horas después del día de fin.</Texto>
              <Texto>Si nadie reporta un problema, el alquiler se cierra solo 48 horas después del día de fin.</Texto>
            </Tarjeta>
          </>
        )}

        <Texto variante="titulo-2" accessibilityRole="header">Avance</Texto>
        <Tarjeta><LineaTiempo pasos={pasosDe(s)} /></Tarjeta>

        <Texto variante="titulo-2" accessibilityRole="header">Costos</Texto>
        <Tarjeta>
          <Linea nombre={`Alquiler (${formatearPrecio(m.pricePerDay)} × ${m.days})`} valor={formatearPrecio(m.rentalAmount)} />
          <Linea nombre="Póliza" valor={formatearPrecio(m.policyCost)} />
          {m.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(m.shippingCost)} />}
          {m.serviceFee > 0 && <Linea nombre="Tarifa de servicio" valor={formatearPrecio(m.serviceFee)} />}
          <View style={[estilos.separador, { backgroundColor: colores.line }]} />
          <Linea nombre="Total" valor={formatearPrecio(m.totalAmount)} fuerte />
          {/* La comisión y lo que recibe solo los ve el dueño */}
          {s.payoutAmount !== undefined && (
            <>
              {!!s.commissionAmount && <Linea nombre="Comisión de Circula" valor={'-' + formatearPrecio(s.commissionAmount)} />}
              <Linea nombre="Recibes por el alquiler" valor={formatearPrecio(s.payoutAmount)} />
            </>
          )}
        </Tarjeta>

        <Boton texto="Ver la publicación" variante="texto" onPress={() => router.push(`/publicacion/${s.listing.id}`)} />
      </ScrollView>

      {(!!acciones || !!error) && (
        <View style={[estilos.pie, { backgroundColor: colores.surface, borderColor: colores.line, paddingBottom: margenPie(enPantalla ? bottom : 0) }]}>
          <View style={estilos.pieInterior}>
            {error ? <Aviso tipo="error" texto={error} /> : null}
            {acciones}
          </View>
        </View>
      )}

      <Dialogo
        visible={!!dialogo}
        titulo={dialogo?.titulo ?? ''}
        mensaje={dialogo?.mensaje ?? ''}
        textoConfirmar={dialogo?.boton ?? ''}
        destructivo={dialogo?.destructivo}
        cargando={!!confirmar && trabajando === confirmar}
        onConfirmar={() => confirmar && hacer(confirmar)}
        onCancelar={() => setConfirmar(null)}
      />
      {reportes.length > 0 && (
        <HojaReporte visible={reportar} solicitud={s} tipos={reportes} onCerrar={() => { setReportar(false); onCambio(); avisarCambio(); }} />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { padding: espacio[4], gap: espacio[4] },
  centrado: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  anillo: { alignItems: 'center', paddingVertical: espacio[6] },
  textoCentro: { textAlign: 'center' },
  objeto: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  separador: { height: 1 },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3], flexWrap: 'wrap' },
  pie: { borderTopWidth: 1, paddingTop: espacio[4], paddingHorizontal: espacio[4] },
  pieInterior: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: espacio[2] },
});
