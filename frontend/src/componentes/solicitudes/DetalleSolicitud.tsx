// Seguimiento de una solicitud: anillo de avance, objeto, fechas, avance paso a paso y costos.
// Abajo, fijas, las acciones según el estado:
// HU 10 aceptar o rechazar (quien ofrece), HU 11 pagar (quien alquila), HU 34-35 reportar (quien ofrece).
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import { Reservation } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import Miniatura from '@/componentes/base/Miniatura';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio, margenPie } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { etiquetaSolicitud, Lado, pasoActual, PASOS, siguienteAccion } from '@/utilidades/estadosSolicitud';
import { diasEntre } from '@/utilidades/fechas';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';
import AnilloAvance from './AnilloAvance';
import HojaReporte from './HojaReporte';
import LineaTiempo, { Paso } from './LineaTiempo';

type Props = { solicitud: Reservation; lado: Lado; onCambio: () => void; enPantalla?: boolean };

function Linea({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
      <Texto variante="titulo-3">{valor}</Texto>
    </View>
  );
}

// Pasos de la línea de tiempo. Solo se conocen las fechas de entrega y devolución.
function pasosDe(s: Reservation): Paso[] {
  if (s.status === 'REJECTED' || s.status === 'CANCELLED') {
    return [
      { titulo: PASOS[0], estado: 'hecho' },
      { titulo: s.status === 'REJECTED' ? 'Solicitud rechazada' : 'Solicitud cancelada', estado: 'fallo' },
    ];
  }
  const hechos = pasoActual(s.status);
  const fechas: Record<number, string> = { 3: formatearFecha(s.startDate), 4: formatearFecha(s.endDate) };
  return PASOS.map((titulo, i) => {
    if (i < hechos) return { titulo, estado: 'hecho', detalle: fechas[i] };
    if (i === hechos) return { titulo, estado: 'actual', detalle: fechas[i] ? `Siguiente paso · ${fechas[i]}` : 'Siguiente paso' };
    return { titulo, estado: 'pendiente', detalle: fechas[i] };
  });
}

export default function DetalleSolicitud({ solicitud: s, lado, onCambio, enPantalla }: Props) {
  const { colores } = useTema();
  const { bottom } = useSafeAreaInsets();
  const [rechazar, setRechazar] = useState(false);
  const [reportar, setReportar] = useState(false);
  const [trabajando, setTrabajando] = useState<'aceptar' | 'rechazar' | null>(null);
  const [error, setError] = useState('');
  // La publicación da la foto y quién la ofrece (puede no existir si se eliminó)
  const pedirPublicacion = useCallback(() => publicaciones.ver(s.listingId).catch(() => null), [s.listingId]);
  const { datos: publicacion } = useCarga(pedirPublicacion);
  const estado = etiquetaSolicitud(s.status, lado);
  const dias = diasEntre(s.startDate, s.endDate);
  const cerrada = s.status === 'REJECTED' || s.status === 'CANCELLED';

  async function responder(aceptar: boolean) {
    setTrabajando(aceptar ? 'aceptar' : 'rechazar');
    setError('');
    try {
      await solicitudes.responder(s.id, aceptar);
      onCambio();
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setTrabajando(null);
    setRechazar(false);
  }

  let acciones = null;
  if (lado === 'recibida' && s.status === 'PENDING') {
    acciones = (
      <>
        <Boton texto="Aceptar solicitud" onPress={() => responder(true)} cargando={trabajando === 'aceptar'}
          accessibilityLabel={`Aceptar la solicitud de ${s.listing.name}`} />
        <Boton texto="Rechazar" variante="destructivo" onPress={() => setRechazar(true)}
          accessibilityLabel={`Rechazar la solicitud de ${s.listing.name}`} />
      </>
    );
  } else if (lado === 'enviada' && s.status === 'ACCEPTED') {
    acciones = (
      <Boton texto="Pagar ahora" onPress={() => router.push(`/pago/${s.id}`)}
        accessibilityLabel={`Pagar el alquiler de ${s.listing.name}`} />
    );
  } else if (lado === 'recibida' && s.status === 'RETURNED') {
    acciones = (
      <Boton texto="Reportar un problema" variante="destructivo" onPress={() => setReportar(true)}
        accessibilityLabel={`Reportar daños o que no devolvieron ${s.listing.name}`} />
    );
  }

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
        </Tarjeta>

        <Tarjeta>
          <View style={estilos.objeto}>
            <Miniatura foto={s.listing.images[0]} categoria={publicacion?.category.name} tam={64} />
            <View style={estilos.flex}>
              <Texto variante="titulo-tarjeta">{s.listing.name}</Texto>
              {lado === 'enviada' && publicacion?.owner && (
                <Texto variante="pista" color="ink2">Lo ofrece: {publicacion.owner.name}</Texto>
              )}
              {lado === 'recibida' && (
                <Texto variante="pista" color="ink2">{s.renterName ? `Lo solicita: ${s.renterName}` : 'Tu publicación'}</Texto>
              )}
            </View>
          </View>
          <View style={[estilos.separador, { backgroundColor: colores.line }]} />
          <Linea nombre="Fechas" valor={`${formatearFecha(s.startDate)} al ${formatearFecha(s.endDate)}`} />
          <Linea nombre="Días" valor={dias === 1 ? '1 día' : `${dias} días`} />
          {!!publicacion?.preciseLocation && <Linea nombre="Dirección" valor={publicacion.preciseLocation} />}
        </Tarjeta>

        <Texto variante="titulo-2" accessibilityRole="header">Avance</Texto>
        <Tarjeta><LineaTiempo pasos={pasosDe(s)} /></Tarjeta>

        <Texto variante="titulo-2" accessibilityRole="header">Costos</Texto>
        <Tarjeta>
          <Linea nombre="Alquiler" valor={formatearPrecio(s.price)} />
          <Linea nombre="Póliza" valor={formatearPrecio(s.policyCost)} />
          {s.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(s.shippingCost)} />}
          <View style={[estilos.separador, { backgroundColor: colores.line }]} />
          <Linea nombre="Total" valor={formatearPrecio(s.total)} fuerte />
          {!!s.paymentRef && <Texto variante="pista" color="ink2">Referencia de pago: {s.paymentRef}</Texto>}
        </Tarjeta>

        <Boton texto="Ver la publicación" variante="texto" onPress={() => router.push(`/publicacion/${s.listingId}`)} />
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
        visible={rechazar}
        titulo="¿Rechazar la solicitud?"
        mensaje="La persona verá que no puedes alquilarlo en esas fechas."
        textoConfirmar="Rechazar"
        destructivo
        cargando={trabajando === 'rechazar'}
        onConfirmar={() => responder(false)}
        onCancelar={() => setRechazar(false)}
      />
      <HojaReporte visible={reportar} solicitud={s} onCerrar={() => setReportar(false)} />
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
