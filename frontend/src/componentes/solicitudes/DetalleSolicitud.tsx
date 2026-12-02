// Detalle de una solicitud: fechas, costos y lo que se puede hacer según el estado.
// HU 10: aceptar o rechazar (quien ofrece). HU 51: ver el estado de lo que pediste.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Reservation } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio } from '@/tema/tema';
import { etiquetaSolicitud, Lado } from '@/utilidades/estadosSolicitud';
import { diasEntre } from '@/utilidades/fechas';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';

type Props = { solicitud: Reservation; lado: Lado; onCambio: () => void };

function Linea({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'}>{valor}</Texto>
    </View>
  );
}

// Qué significa el estado para cada lado
function explicacion(s: Reservation, lado: Lado) {
  const tuya = lado === 'enviada';
  switch (s.status) {
    case 'PENDING':
      return tuya ? 'El dueño todavía no responde.' : 'Revisa las fechas y responde la solicitud.';
    case 'ACCEPTED':
      return tuya ? 'Te aceptaron. Paga para confirmar el alquiler.' : 'Aceptaste. Falta que la persona pague.';
    case 'REJECTED':
      return tuya ? 'El dueño no puede prestarlo en esas fechas.' : 'Rechazaste esta solicitud.';
    case 'PAID':
      return 'Pago confirmado. La entrega se marca sola el día de inicio.';
    case 'DELIVERED':
      return 'El alquiler está en curso. La devolución se marca sola al terminar.';
    case 'RETURNED':
      return 'El alquiler terminó.';
    default:
      return 'Esta solicitud se canceló.';
  }
}

export default function DetalleSolicitud({ solicitud: s, lado, onCambio }: Props) {
  const [rechazar, setRechazar] = useState(false);
  const [trabajando, setTrabajando] = useState<'aceptar' | 'rechazar' | null>(null);
  const [error, setError] = useState('');
  const estado = etiquetaSolicitud(s.status, lado);
  const dias = diasEntre(s.startDate, s.endDate);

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

  return (
    <ScrollView contentContainerStyle={estilos.contenido}>
      <View style={estilos.cabecera}>
        <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />
        <Texto variante="titulo-2" accessibilityRole="header">{s.listing.name}</Texto>
        <Texto color="ink2">{explicacion(s, lado)}</Texto>
      </View>

      <Tarjeta>
        <Texto variante="titulo-3">Fechas</Texto>
        <Texto>{formatearFecha(s.startDate)} al {formatearFecha(s.endDate)} · {dias === 1 ? '1 día' : `${dias} días`}</Texto>
      </Tarjeta>

      <Tarjeta>
        <Texto variante="titulo-3">Costos</Texto>
        <Linea nombre="Alquiler" valor={formatearPrecio(s.price)} />
        <Linea nombre="Póliza" valor={formatearPrecio(s.policyCost)} />
        {s.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(s.shippingCost)} />}
        <Linea nombre="Total" valor={formatearPrecio(s.total)} fuerte />
        {s.paymentRef && <Texto variante="pista" color="ink2">Referencia de pago: {s.paymentRef}</Texto>}
      </Tarjeta>

      {error ? <Aviso tipo="error" texto={error} /> : null}

      {lado === 'recibida' && s.status === 'PENDING' && (
        <View style={estilos.acciones}>
          <Boton texto="Aceptar" onPress={() => responder(true)} cargando={trabajando === 'aceptar'}
            accessibilityLabel={`Aceptar la solicitud de ${s.listing.name}`} />
          <Boton texto="Rechazar" variante="destructivo" onPress={() => setRechazar(true)}
            accessibilityLabel={`Rechazar la solicitud de ${s.listing.name}`} />
        </View>
      )}

      {lado === 'enviada' && s.status === 'ACCEPTED' && (
        <Boton texto={`Pagar ${formatearPrecio(s.total)}`} onPress={() => router.push(`/pago/${s.id}`)}
          accessibilityLabel={`Pagar el alquiler de ${s.listing.name}`} />
      )}

      {lado === 'recibida' && s.status === 'RETURNED' && (
        <Boton texto="Reportar un problema" variante="secundario" onPress={() => router.push(`/reporte/${s.id}`)}
          accessibilityLabel={`Reportar un problema con el alquiler de ${s.listing.name}`} />
      )}

      <Boton texto="Ver la publicación" variante="texto" onPress={() => router.push(`/publicacion/${s.listingId}`)} />

      <Dialogo
        visible={rechazar}
        titulo="¿Rechazar la solicitud?"
        mensaje="La persona verá que no puedes prestarlo en esas fechas."
        textoConfirmar="Rechazar"
        destructivo
        cargando={trabajando === 'rechazar'}
        onConfirmar={() => responder(false)}
        onCancelar={() => setRechazar(false)}
      />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio[4], gap: espacio[4] },
  cabecera: { gap: espacio[2] },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3] },
  acciones: { gap: espacio[3] },
});
