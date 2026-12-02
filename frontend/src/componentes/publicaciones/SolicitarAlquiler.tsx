// HU 9: Solicitar alquiler. Se eligen las fechas y se ve el costo estimado antes de enviar.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import { Listing } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Calendario from '@/componentes/base/Calendario';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio } from '@/tema/tema';
import { calcularCostos } from '@/utilidades/costos';
import { aIso } from '@/utilidades/fechas';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';

function Linea({ nombre, valor, fuerte }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
      <Texto variante={fuerte ? 'titulo-3' : 'cuerpo'}>{valor}</Texto>
    </View>
  );
}

export default function SolicitarAlquiler({ publicacion }: { publicacion: Listing }) {
  const [inicio, setInicio] = useState<Date | null>(null);
  const [fin, setFin] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  // Si solo se eligió un día, el alquiler es de ese día
  const desde = inicio && aIso(inicio);
  const hasta = inicio && aIso(fin ?? inicio);
  const costos = desde && hasta ? calcularCostos(publicacion.price, desde, hasta) : null;

  function cambiarFechas(a: Date | null, b: Date | null) {
    setInicio(a);
    setFin(b);
    setError('');
  }

  async function solicitar() {
    if (!desde || !hasta) {
      setError('Elige en el calendario el día de inicio y el de fin.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await publicaciones.solicitar(publicacion.id, desde, hasta);
      setEnviada(true);
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setEnviando(false);
  }

  if (enviada) {
    return (
      <Tarjeta>
        <Aviso tipo="exito" texto="Solicitud enviada. Te avisamos cuando el dueño la acepte o la rechace." />
        <Boton texto="Ver mis solicitudes" variante="secundario" onPress={() => router.push('/solicitudes')} />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta>
      <Texto variante="titulo-3" accessibilityRole="header">¿Cuándo lo necesitas?</Texto>
      <Texto variante="pista" color="ink2">Toca el día de inicio y luego el de devolución.</Texto>
      <Calendario inicio={inicio} fin={fin} onCambiar={cambiarFechas} />
      {costos && desde && hasta && (
        <View style={estilos.resumen} accessibilityLiveRegion="polite">
          <Texto color="ink2">
            {formatearFecha(desde)} al {formatearFecha(hasta)} · {costos.dias === 1 ? '1 día' : `${costos.dias} días`}
          </Texto>
          <Linea nombre={`${formatearPrecio(publicacion.price)} × ${costos.dias}`} valor={formatearPrecio(costos.price)} />
          <Linea nombre="Póliza (10 %)" valor={formatearPrecio(costos.policyCost)} />
          <Linea nombre="Total estimado" valor={formatearPrecio(costos.total)} fuerte />
          <Texto variante="pista" color="ink3">Pagas solo cuando el dueño acepte.</Texto>
        </View>
      )}
      {error ? <Aviso tipo="error" texto={error} /> : null}
      <Boton texto="Solicitar alquiler" onPress={solicitar} cargando={enviando} />
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  resumen: { gap: espacio[2] },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3] },
});
