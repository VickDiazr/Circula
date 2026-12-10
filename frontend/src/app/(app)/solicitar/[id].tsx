// HU 9: Solicitar alquiler. Se eligen las fechas y cómo se entrega, y se ve el total desglosado antes de enviar.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import { MetodoEntrega } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Calendario from '@/componentes/base/Calendario';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Insignia from '@/componentes/base/Insignia';
import Miniatura from '@/componentes/base/Miniatura';
import OpcionTarjeta from '@/componentes/base/OpcionTarjeta';
import Resultado from '@/componentes/base/Resultado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { calcularMontos, TARIFAS_EJEMPLO } from '@/utilidades/costos';
import { claveDia } from '@/utilidades/fechas';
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

function verSolicitudes() {
  router.dismissAll();
  router.navigate('/solicitudes');
}

export default function Solicitar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedir = useCallback(() => publicaciones.ver(Number(id)), [id]);
  const { datos: p, cargando, error: errorCarga, recargar } = useCarga(pedir);
  const [inicio, setInicio] = useState<Date | null>(null);
  const [fin, setFin] = useState<Date | null>(null);
  const [entrega, setEntrega] = useState<MetodoEntrega>('PICKUP');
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
  const desde = inicio && claveDia(inicio);
  const hasta = inicio && claveDia(fin ?? inicio);
  // Estimado con las tarifas de ejemplo; el total que vale es el que devuelve el servidor
  const costos = desde && hasta ? calcularMontos(p.pricePerDay, desde, hasta, entrega) : null;

  async function solicitar() {
    if (!desde || !hasta || !p) return;
    setEnviando(true);
    setError('');
    try {
      await solicitudes.solicitar(p.id, desde, hasta, entrega);
      setEnviada(true);
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setEnviando(false);
  }

  if (enviada && desde && hasta) {
    return (
      <Resultado titulo="Solicitud enviada"
        mensaje={`Pediste ${p.title} del ${formatearFecha(desde)} al ${formatearFecha(hasta)}. Te avisamos cuando ${p.owner.name} responda (tiene 24 horas); pagas solo si te aceptan.`}
        acciones={
          <>
            <Boton texto="Ver mis solicitudes" onPress={verSolicitudes} />
            <Boton texto="Seguir explorando" variante="texto" onPress={() => router.dismissTo('/')} />
          </>
        } />
    );
  }

  const pie = (
    <>
      {error ? <Aviso tipo="error" texto={error} /> : null}
      <Boton texto={costos ? `Enviar solicitud · ${formatearPrecio(costos.totalAmount)}` : 'Elige las fechas'}
        onPress={solicitar} cargando={enviando} deshabilitado={!costos} />
    </>
  );

  return (
    <Contenedor titulo="Tu solicitud" pie={pie}>
      <Tarjeta style={estilos.objeto}>
        <Miniatura foto={p.coverImageUrl ?? undefined} categoria={p.category.name} tam={72} />
        <View style={estilos.flex}>
          <Insignia texto="Alquiler" icono="pricetag-outline" />
          <Texto variante="titulo-tarjeta">{p.title}</Texto>
          <Texto variante="pista" color="ink2">{p.owner.name}</Texto>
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

      <Texto variante="titulo-2" accessibilityRole="header">¿Cómo lo recibes?</Texto>
      <View style={estilos.opciones} accessibilityRole="radiogroup" accessibilityLabel="Cómo lo recibes">
        <OpcionTarjeta titulo="Lo recojo" icono="walk-outline" seleccionada={entrega === 'PICKUP'} onPress={() => setEntrega('PICKUP')} />
        <OpcionTarjeta titulo={`Envío (${TARIFAS_EJEMPLO.envio ? formatearPrecio(TARIFAS_EJEMPLO.envio) : "sin costo"})`} icono="bicycle-outline"
          seleccionada={entrega === 'SHIPPING'} onPress={() => setEntrega('SHIPPING')} />
      </View>

      {costos && desde && hasta && (
        <>
          <Texto variante="titulo-2" accessibilityRole="header">Costo estimado</Texto>
          <Tarjeta>
            <View accessibilityLiveRegion="polite" style={estilos.costos}>
              <Linea nombre="Alquiler" detalle={`${costos.days === 1 ? '1 día' : `${costos.days} días`} × ${formatearPrecio(p.pricePerDay)}`}
                valor={formatearPrecio(costos.rentalAmount)} />
              <Linea nombre="Póliza obligatoria" detalle="Respaldo ante daños" valor={formatearPrecio(costos.policyCost)} />
              {costos.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(costos.shippingCost)} />}
              {costos.serviceFee > 0 && <Linea nombre="Tarifa de servicio" valor={formatearPrecio(costos.serviceFee)} />}
              <Linea nombre="Total" valor={formatearPrecio(costos.totalAmount)} fuerte />
              <Texto variante="pista" color="ink3">
                Del {formatearFecha(desde)} al {formatearFecha(hasta)}. Pagas solo cuando acepten tu solicitud.
              </Texto>
            </View>
          </Tarjeta>
        </>
      )}
      <Aviso tipo="info" texto="No hay depósito. Solo pagas si el dueño acepta tu solicitud." />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  objeto: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1, gap: 4 },
  costos: { gap: espacio[3] },
  opciones: { gap: espacio[3] },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3], alignItems: 'flex-start' },
});
