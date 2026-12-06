// HU 9: Solicitar alquiler. Se eligen las fechas y se ve el costo estimado antes de enviar.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Calendario from '@/componentes/base/Calendario';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Insignia from '@/componentes/base/Insignia';
import Miniatura from '@/componentes/base/Miniatura';
import Resultado from '@/componentes/base/Resultado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { calcularCostos } from '@/utilidades/costos';
import { aIso } from '@/utilidades/fechas';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

function Linea({ nombre, detalle, valor, fuerte }: { nombre: string; detalle?: string; valor: string; fuerte?: boolean }) {
  return (
    <View style={estilos.linea}>
      <View style={estilos.flex}>
        <Texto variante={fuerte ? 'titulo-2' : 'cuerpo'} color={fuerte ? 'ink' : 'ink2'}>{nombre}</Texto>
        {detalle && <Texto variante="pista" color="ink3">{detalle}</Texto>}
      </View>
      <Texto variante={fuerte ? 'titulo-2' : 'titulo-3'}>{valor}</Texto>
    </View>
  );
}

export default function Solicitar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedir = useCallback(() => publicaciones.ver(Number(id)), [id]);
  const { datos: p, cargando, error: errorCarga, recargar } = useCarga(pedir);
  const [inicio, setInicio] = useState<Date | null>(null);
  const [fin, setFin] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  if (cargando) return <Contenedor titulo="Tu solicitud"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (errorCarga || !p) {
    return (
      <Contenedor titulo="Tu solicitud">
        <EstadoPantalla tipo="error" mensaje={errorCarga || 'No encontramos esta publicación.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  // Si solo se eligió un día, el alquiler es de ese día
  const desde = inicio && aIso(inicio);
  const hasta = inicio && aIso(fin ?? inicio);
  const costos = desde && hasta ? calcularCostos(p.price, desde, hasta) : null;

  async function solicitar() {
    if (!desde || !hasta || !p) return;
    setEnviando(true);
    setError('');
    try {
      await publicaciones.solicitar(p.id, desde, hasta);
      setEnviada(true);
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setEnviando(false);
  }

  if (enviada && desde && hasta) {
    return (
      <Resultado titulo="Solicitud enviada"
        mensaje={`Pediste ${p.name} del ${formatearFecha(desde)} al ${formatearFecha(hasta)}. Te avisamos cuando ${p.owner?.name ?? 'el dueño'} responda; pagas solo si te aceptan.`}
        acciones={
          <>
            <Boton texto="Ver mis solicitudes" onPress={() => router.dismissTo('/solicitudes')} />
            <Boton texto="Seguir explorando" variante="texto" onPress={() => router.dismissTo('/')} />
          </>
        } />
    );
  }

  const pie = (
    <>
      {error ? <Aviso tipo="error" texto={error} /> : null}
      <Boton texto={costos ? `Enviar solicitud · ${formatearPrecio(costos.total)}` : 'Elige las fechas'}
        onPress={solicitar} cargando={enviando} deshabilitado={!costos} />
    </>
  );

  return (
    <Contenedor titulo="Tu solicitud" pie={pie}>
      <Tarjeta style={estilos.objeto}>
        <Miniatura foto={p.images[0]} categoria={p.category.name} tam={72} />
        <View style={estilos.flex}>
          <Insignia texto="Alquiler" icono="pricetag-outline" />
          <Texto variante="titulo-tarjeta">{p.name}</Texto>
          <Texto variante="pista" color="ink2">{p.owner?.name}</Texto>
        </View>
      </Tarjeta>

      <Texto variante="titulo-2" accessibilityRole="header">Elige las fechas</Texto>
      <Tarjeta>
        <Calendario inicio={inicio} fin={fin} ocupados={p.busyDates}
          onCambiar={(a, b) => { setInicio(a); setFin(b); setError(''); }} />
        <Texto variante="pista" color="ink2">
          Toca el día de inicio y luego el día de devolución.{p.busyDates?.length ? ' Los días tachados ya están ocupados.' : ''}
        </Texto>
      </Tarjeta>

      {costos && desde && hasta && (
        <>
          <Texto variante="titulo-2" accessibilityRole="header">Costo estimado</Texto>
          <Tarjeta>
            <View accessibilityLiveRegion="polite" style={estilos.costos}>
              <Linea nombre="Alquiler" detalle={`${costos.dias === 1 ? '1 día' : `${costos.dias} días`} × ${formatearPrecio(p.price)}`}
                valor={formatearPrecio(costos.price)} />
              <Linea nombre="Póliza obligatoria" detalle="10 % del alquiler" valor={formatearPrecio(costos.policyCost)} />
              <Linea nombre="Total" valor={formatearPrecio(costos.total)} fuerte />
              <Texto variante="pista" color="ink3">
                Del {formatearFecha(desde)} al {formatearFecha(hasta)}. Pagas solo cuando acepten tu solicitud.
              </Texto>
            </View>
          </Tarjeta>
        </>
      )}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  objeto: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1, gap: 4 },
  costos: { gap: espacio[3] },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3], alignItems: 'flex-start' },
});
